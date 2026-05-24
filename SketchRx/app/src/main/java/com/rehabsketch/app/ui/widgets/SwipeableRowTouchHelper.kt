package com.rehabsketch.app.ui.widgets

import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.ItemTouchHelper
import androidx.recyclerview.widget.RecyclerView
import com.rehabsketch.app.R

class SwipeableRowTouchHelper(
    private val canSwipe: (RecyclerView.ViewHolder) -> Boolean,
    private val onSwipeLeft: (RecyclerView.ViewHolder) -> Unit,
    private val onSwipeRight: (RecyclerView.ViewHolder) -> Unit,
    private val leftLabel: String,
    private val rightLabel: String,
    private val leftColorRes: Int = R.color.accent,
    private val rightColorRes: Int = R.color.accent_container,
) {
    fun attach(recyclerView: RecyclerView): ItemTouchHelper {
        val paint = Paint().apply {
            isAntiAlias = true
            textSize = 40f
            color = Color.WHITE
        }
        val textPaint = Paint(paint)

        val helper =
            ItemTouchHelper(
                object : ItemTouchHelper.SimpleCallback(0, ItemTouchHelper.LEFT or ItemTouchHelper.RIGHT) {
                    override fun onMove(
                        recyclerView: RecyclerView,
                        viewHolder: RecyclerView.ViewHolder,
                        target: RecyclerView.ViewHolder,
                    ): Boolean = false

                    override fun onSwiped(viewHolder: RecyclerView.ViewHolder, direction: Int) {
                        when (direction) {
                            ItemTouchHelper.LEFT -> onSwipeLeft(viewHolder)
                            ItemTouchHelper.RIGHT -> onSwipeRight(viewHolder)
                        }
                    }

                    override fun getSwipeDirs(
                        recyclerView: RecyclerView,
                        viewHolder: RecyclerView.ViewHolder,
                    ): Int = if (canSwipe(viewHolder)) super.getSwipeDirs(recyclerView, viewHolder) else 0

                    override fun onChildDraw(
                        c: Canvas,
                        recyclerView: RecyclerView,
                        viewHolder: RecyclerView.ViewHolder,
                        dX: Float,
                        dY: Float,
                        actionState: Int,
                        isCurrentlyActive: Boolean,
                    ) {
                        if (actionState != ItemTouchHelper.ACTION_STATE_SWIPE || dX == 0f || !canSwipe(viewHolder)) {
                            super.onChildDraw(c, recyclerView, viewHolder, dX, dY, actionState, isCurrentlyActive)
                            return
                        }
                        val child = viewHolder.itemView
                        val ctx = recyclerView.context
                        val bg =
                            RectF(
                                child.left.toFloat(),
                                child.top.toFloat(),
                                child.right.toFloat(),
                                child.bottom.toFloat(),
                            )
                        if (dX > 0) {
                            bg.right = child.left + dX
                            paint.color = ContextCompat.getColor(ctx, rightColorRes)
                            c.drawRect(bg, paint)
                            c.drawText(
                                rightLabel,
                                child.left + 32f,
                                child.top + child.height / 2f + 14f,
                                textPaint,
                            )
                        } else {
                            bg.left = child.right + dX
                            paint.color = ContextCompat.getColor(ctx, leftColorRes)
                            c.drawRect(bg, paint)
                            val tw = textPaint.measureText(leftLabel)
                            c.drawText(
                                leftLabel,
                                child.right - dX - tw - 32f,
                                child.top + child.height / 2f + 14f,
                                textPaint,
                            )
                        }
                        super.onChildDraw(c, recyclerView, viewHolder, dX, dY, actionState, isCurrentlyActive)
                    }
                },
            )
        helper.attachToRecyclerView(recyclerView)
        return helper
    }
}
