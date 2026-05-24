package com.rehabsketch.app

import android.content.Intent
import android.os.Bundle
import android.view.View
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.widget.doOnTextChanged
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import com.rehabsketch.app.databinding.ActivityMainBinding
import com.rehabsketch.app.util.AgentDebugLog
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private val auth: FirebaseAuth by lazy { FirebaseAuth.getInstance() }
    private val credentialManager by lazy { CredentialManager.create(this) }
    private var signUpMode = false

    private val authListener = FirebaseAuth.AuthStateListener { firebaseAuth ->
        updateUi(firebaseAuth.currentUser)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.emailInput.doOnTextChanged { _, _, _, _ -> hideError() }
        binding.passwordInput.doOnTextChanged { _, _, _, _ -> hideError() }

        binding.emailSubmitButton.setOnClickListener { onEmailSubmit() }
        binding.signInTab.setOnClickListener { setAuthMode(signUp = false) }
        binding.signUpTab.setOnClickListener { setAuthMode(signUp = true) }
        binding.googleButton.setOnClickListener { onGoogleSignIn() }

        setAuthMode(signUp = false)
        updateUi(auth.currentUser)
    }

    override fun onStart() {
        super.onStart()
        auth.addAuthStateListener(authListener)
    }

    override fun onStop() {
        super.onStop()
        auth.removeAuthStateListener(authListener)
    }

    private fun setAuthMode(signUp: Boolean) {
        signUpMode = signUp
        binding.signInTab.setBackgroundResource(
            if (signUp) R.drawable.bg_auth_segment_unselected else R.drawable.bg_auth_segment_selected,
        )
        binding.signUpTab.setBackgroundResource(
            if (signUp) R.drawable.bg_auth_segment_selected else R.drawable.bg_auth_segment_unselected,
        )
        binding.signInTab.setTextColor(
            ContextCompat.getColor(
                this,
                if (signUp) R.color.ink_muted else R.color.on_primary,
            ),
        )
        binding.signUpTab.setTextColor(
            ContextCompat.getColor(
                this,
                if (signUp) R.color.on_primary else R.color.ink_muted,
            ),
        )
        binding.emailSubmitButton.text = getString(
            if (signUpMode) R.string.create_account else R.string.sign_in,
        )
        hideError()
    }

    private fun onEmailSubmit() {
        val email = binding.emailInput.text?.toString()?.trim().orEmpty()
        val password = binding.passwordInput.text?.toString().orEmpty()
        if (email.isEmpty() || password.isEmpty()) {
            showError("Enter email and password.")
            return
        }
        hideError()
        setLoading(true)
        val task = if (signUpMode) {
            auth.createUserWithEmailAndPassword(email, password)
        } else {
            auth.signInWithEmailAndPassword(email, password)
        }
        task.addOnCompleteListener(this) { result ->
            setLoading(false)
            if (!result.isSuccessful) {
                showError(result.exception?.localizedMessage ?: getString(R.string.auth_failed))
            }
        }
    }

    private fun onGoogleSignIn() {
        hideError()
        setLoading(true)
        val webClientId = getString(R.string.default_web_client_id)
        val googleIdOption = GetGoogleIdOption.Builder()
            .setFilterByAuthorizedAccounts(false)
            .setServerClientId(webClientId)
            .build()
        val request = GetCredentialRequest.Builder()
            .addCredentialOption(googleIdOption)
            .build()

        lifecycleScope.launch {
            try {
                val result = credentialManager.getCredential(
                    context = this@MainActivity,
                    request = request,
                )
                val googleCredential = GoogleIdTokenCredential.createFrom(result.credential.data)
                signInWithGoogleToken(googleCredential.idToken)
            } catch (_: GetCredentialCancellationException) {
                setLoading(false)
            } catch (e: GetCredentialException) {
                setLoading(false)
                showError(e.localizedMessage ?: getString(R.string.auth_failed))
            } catch (e: Exception) {
                setLoading(false)
                showError(e.localizedMessage ?: getString(R.string.auth_failed))
            }
        }
    }

    private fun signInWithGoogleToken(idToken: String) {
        setLoading(true)
        val credential = GoogleAuthProvider.getCredential(idToken, null)
        auth.signInWithCredential(credential)
            .addOnCompleteListener(this) { result ->
                setLoading(false)
                if (!result.isSuccessful) {
                    showError(result.exception?.localizedMessage ?: getString(R.string.auth_failed))
                }
            }
    }

    private fun updateUi(user: FirebaseUser?) {
        if (user != null) {
            // #region agent log
            AgentDebugLog.log(
                "MainActivity.kt:updateUi",
                "navigating to MainNavActivity",
                "H3",
                mapOf("uid" to user.uid),
            )
            // #endregion
            startActivity(
                Intent(this, MainNavActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
                },
            )
            finish()
            return
        }
        binding.loginPanel.visibility = View.VISIBLE
        binding.signedInPanel.visibility = View.GONE
        setLoading(false)
    }

    private fun setLoading(loading: Boolean) {
        binding.emailSubmitButton.isEnabled = !loading
        binding.googleButton.isEnabled = !loading
        binding.signInTab.isEnabled = !loading
        binding.signUpTab.isEnabled = !loading
        if (loading && auth.currentUser == null) {
            binding.emailSubmitButton.text = getString(R.string.please_wait)
        } else {
            binding.emailSubmitButton.text = getString(
                if (signUpMode) R.string.create_account else R.string.sign_in,
            )
        }
    }

    private fun showError(message: String) {
        binding.errorText.text = message
        binding.errorText.visibility = View.VISIBLE
    }

    private fun hideError() {
        binding.errorText.visibility = View.GONE
    }
}
