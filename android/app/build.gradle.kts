import java.io.File

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

// رابط سيرفر عافية. ده المكان الوحيد في التطبيق اللي فيه رابط الـ API.
// لما الموقع يتنشر على كلاودفلير على دومين تاني، غيّر القيمة الافتراضية هنا،
// أو حط متغير البيئة AFIA_API_BASE_URL وقت البناء (من غير ما تلمس الكود).
val apiBaseUrl: String =
    (System.getenv("AFIA_API_BASE_URL") ?: "https://afia.mokatroymonk.workers.dev").trim().trimEnd('/')

// التوقيع: الـ workflow بيرجّع ملف المفتاح الثابت من GitHub Secrets،
// فكل نسخة بتطلع بنفس التوقيع، والتحديث من جوه التطبيق بيسطّب فوق النسخة القديمة.
val releaseKeystorePath: String = System.getenv("AFIA_KEYSTORE_FILE") ?: ""
val releaseKeystore = File(releaseKeystorePath)
val hasReleaseKeystore = releaseKeystorePath.isNotBlank() && releaseKeystore.isFile

android {
    namespace = "com.afia.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.afia.app"
        // أندرويد 8 (API 26) وأعلى.
        minSdk = 26
        targetSdk = 35
        // v0.4: مراجعة الأسعار الحية (البانيه بمتوسط السوق المحلي 200 ج.م/كجم)
        versionCode = 4
        versionName = "0.4"

        buildConfigField("String", "API_BASE_URL", "\"$apiBaseUrl\"")
    }

    signingConfigs {
        if (hasReleaseKeystore) {
            create("release") {
                storeFile = releaseKeystore
                storePassword = System.getenv("AFIA_KEYSTORE_PASSWORD") ?: ""
                keyAlias = System.getenv("AFIA_KEY_ALIAS") ?: "afia"
                keyPassword = System.getenv("AFIA_KEY_PASSWORD")
                    ?: System.getenv("AFIA_KEYSTORE_PASSWORD")
                    ?: ""
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release")
                ?: signingConfigs.getByName("debug")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.12.01"))
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-graphics")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    debugImplementation("androidx.compose.ui:ui-tooling")

    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
}
