package com.afia.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.afia.app.ui.AfiaApp
import com.afia.app.ui.theme.AfiaTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            AfiaTheme {
                AfiaApp()
            }
        }
    }
}
