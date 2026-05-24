package com.rehabsketch.app.ui.programs

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.rehabsketch.app.data.ActiveProgramStore
import com.rehabsketch.app.data.ExerciseRepository
import com.rehabsketch.app.data.FavoriteRepository
import com.rehabsketch.app.data.ProgramRepository
import com.rehabsketch.app.model.Exercise
import com.rehabsketch.app.model.ExerciseProgram
import com.rehabsketch.app.model.ProgramExerciseItem
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class SaveStatus {
    Idle,
    Saving,
    Saved,
    Error,
}

data class BuilderUiState(
    val loading: Boolean = true,
    val program: ExerciseProgram? = null,
    val programItems: List<ProgramExerciseItem> = emptyList(),
    val searchQuery: String = "",
    val libraryExercises: List<Exercise> = emptyList(),
    val favoriteIds: Set<String> = emptySet(),
    val saveStatus: SaveStatus = SaveStatus.Idle,
    val saveError: String? = null,
    val shareLinksEnabled: Boolean = true,
) {
    val addedExerciseIds: Set<String> get() = programItems.map { it.exerciseId }.toSet()

    val filteredSearchResults: List<Exercise>
        get() {
            val usable =
                libraryExercises.filter { (it.approved || it.status == "approved") && !it.isArchived }
            val needle = searchQuery.trim().lowercase()
            return if (needle.isBlank()) {
                usable
            } else {
                usable.filter { it.name.lowercase().contains(needle) }
            }
        }
}

class ProgramBuilderViewModel(
    private val programId: String,
    private val userId: String,
) : ViewModel() {

    private val _state = MutableStateFlow(BuilderUiState())
    val state: StateFlow<BuilderUiState> = _state.asStateFlow()

    private var autosaveJob: Job? = null
    private var pendingProgramUpdates: Map<String, Any?>? = null

    init {
        refreshAll()
    }

    fun refreshAll() {
        viewModelScope.launch {
            _state.update { it.copy(loading = true) }
            try {
                val program = ProgramRepository.getProgram(userId, programId)
                val exercises = ExerciseRepository.getAllExercises(userId)
                val favorites = FavoriteRepository.listFavoriteExerciseIds(userId)
                _state.update {
                    it.copy(
                        loading = false,
                        program = program,
                        programItems = program?.items?.sortedBy { item -> item.order }.orEmpty(),
                        libraryExercises = exercises,
                        favoriteIds = favorites,
                    )
                }
            } catch (e: Exception) {
                _state.update { it.copy(loading = false, saveStatus = SaveStatus.Error, saveError = e.localizedMessage) }
            }
        }
    }

    fun setSearchQuery(query: String) {
        _state.update { it.copy(searchQuery = query) }
    }

    fun scheduleAutosave(updates: Map<String, Any?>) {
        pendingProgramUpdates = (pendingProgramUpdates ?: emptyMap()) + updates
        autosaveJob?.cancel()
        autosaveJob =
            viewModelScope.launch {
                _state.update { it.copy(saveStatus = SaveStatus.Saving) }
                delay(800)
                flushAutosave()
            }
    }

    fun saveNow(context: android.content.Context) {
        viewModelScope.launch {
            _state.update { it.copy(saveStatus = SaveStatus.Saving) }
            autosaveJob?.cancel()
            flushAutosave()
            ActiveProgramStore.setLastActiveProgram(context, programId)
        }
    }

    private suspend fun flushAutosave() {
        val updates = pendingProgramUpdates ?: return
        pendingProgramUpdates = null
        try {
            ProgramRepository.updateProgram(userId, programId, updates)
            val program = ProgramRepository.getProgram(userId, programId)
            _state.update {
                it.copy(
                    program = program,
                    programItems = program?.items?.sortedBy { item -> item.order }.orEmpty(),
                    saveStatus = SaveStatus.Saved,
                    saveError = null,
                )
            }
        } catch (e: Exception) {
            pendingProgramUpdates = updates + (pendingProgramUpdates ?: emptyMap())
            _state.update { it.copy(saveStatus = SaveStatus.Error, saveError = e.localizedMessage) }
        }
    }

    fun addExercise(exercise: Exercise, onResult: (AddExerciseResult) -> Unit) {
        viewModelScope.launch {
            val result = ProgramExerciseActions.addExerciseToProgramOrNotify(userId, programId, exercise)
            if (result is AddExerciseResult.Added) {
                refreshProgramItems()
            }
            onResult(result)
        }
    }

    fun removeExercise(item: ProgramExerciseItem) {
        viewModelScope.launch {
            ProgramRepository.removeExerciseFromProgram(userId, programId, item)
            refreshProgramItems()
        }
    }

    fun reorderExercises(ordered: List<ProgramExerciseItem>) {
        val normalized = ordered.mapIndexed { index, item -> item.copy(order = index) }
        _state.update { it.copy(programItems = normalized) }
        viewModelScope.launch {
            try {
                ProgramRepository.reorderProgramItems(userId, programId, normalized)
                _state.update { it.copy(saveStatus = SaveStatus.Saved) }
            } catch (e: Exception) {
                refreshProgramItems()
                _state.update { it.copy(saveStatus = SaveStatus.Error, saveError = e.localizedMessage) }
            }
        }
    }

    fun updateDosage(itemId: String, updates: Map<String, Any?>) {
        viewModelScope.launch {
            try {
                ProgramRepository.updateProgramItem(userId, programId, itemId, updates)
                refreshProgramItems()
                _state.update { it.copy(saveStatus = SaveStatus.Saved) }
            } catch (e: Exception) {
                _state.update { it.copy(saveStatus = SaveStatus.Error, saveError = e.localizedMessage) }
            }
        }
    }

    fun toggleFavorite(exerciseId: String) {
        viewModelScope.launch {
            val nowFavorite = FavoriteRepository.toggleFavorite(userId, exerciseId)
            _state.update { current ->
                val next =
                    if (nowFavorite) {
                        current.favoriteIds + exerciseId
                    } else {
                        current.favoriteIds - exerciseId
                    }
                current.copy(favoriteIds = next)
            }
        }
    }

    private suspend fun refreshProgramItems() {
        val program = ProgramRepository.getProgram(userId, programId)
        _state.update {
            it.copy(
                program = program,
                programItems = program?.items?.sortedBy { item -> item.order }.orEmpty(),
            )
        }
    }

    class Factory(
        private val programId: String,
        private val userId: String,
    ) : ViewModelProvider.Factory {
        @Suppress("UNCHECKED_CAST")
        override fun <T : ViewModel> create(modelClass: Class<T>): T =
            ProgramBuilderViewModel(programId, userId) as T
    }
}
