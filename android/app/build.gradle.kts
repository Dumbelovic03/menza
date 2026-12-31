import org.gradle.api.DefaultTask
import org.gradle.api.file.ConfigurableFileCollection
import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.tasks.InputFile
import org.gradle.api.tasks.InputFiles
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.PathSensitive
import org.gradle.api.tasks.PathSensitivity
import org.gradle.api.tasks.TaskAction
import java.io.File
import java.util.Base64

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

abstract class SyncWebAssetsTask : DefaultTask() {
    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val webFiles: ConfigurableFileCollection

    @get:InputFiles
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val vendorFiles: ConfigurableFileCollection

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @TaskAction
    fun sync() {
        val dst = File(outputDir.get().asFile, "www")
        dst.deleteRecursively()
        dst.mkdirs()
        for (file in webFiles.files) {
            if (file.isFile) {
                file.copyTo(File(dst, file.name), overwrite = true)
            }
        }
        val vendorDst = File(dst, "vendor")
        vendorDst.mkdirs()
        for (file in vendorFiles.files) {
            if (file.isFile) {
                file.copyTo(File(vendorDst, file.name), overwrite = true)
            }
        }
    }
}

abstract class SyncAppIconTask : DefaultTask() {
    @get:InputFile
    @get:PathSensitive(PathSensitivity.NAME_ONLY)
    abstract val iconFile: RegularFileProperty

    @get:InputFile
    @get:PathSensitive(PathSensitivity.NAME_ONLY)
    abstract val bowlSvgFile: RegularFileProperty

    @get:OutputDirectory
    abstract val outputDir: DirectoryProperty

    @TaskAction
    fun sync() {
        val out = outputDir.get().asFile
        out.deleteRecursively()
        val mipmap = File(out, "mipmap-xxxhdpi")
        mipmap.mkdirs()
        val icon = iconFile.get().asFile
        if (icon.isFile) {
            icon.copyTo(File(mipmap, "ic_launcher.png"), overwrite = true)
            icon.copyTo(File(mipmap, "ic_launcher_round.png"), overwrite = true)
        }
        val bowlSvg = bowlSvgFile.get().asFile
        if (bowlSvg.isFile) {
            val text = bowlSvg.readText(Charsets.UTF_8)
            val prefix = "data:image/webp;base64,"
            val start = text.indexOf(prefix)
            if (start >= 0) {
                val end = text.indexOf('"', start + prefix.length)
                if (end > start) {
                    val bytes = Base64.getDecoder().decode(text.substring(start + prefix.length, end))
                    val drawableDir = File(out, "drawable-nodpi")
                    drawableDir.mkdirs()
                    File(drawableDir, "ic_splash_bowl.webp").writeBytes(bytes)
                }
            }
        }
    }
}

val webRoot = rootProject.projectDir.parentFile
val bundledWebFiles = listOf(
    "index.html",
    "manifest.webmanifest",
    "style.css",
    "dashboard.css",
    "menu.js",
    "menus.json",
    "restaurants.js",
    "mapa.js",
    "sc.js",
    "menzza.js",
    "logo.js",
    "nfc.js",
    "bowl.svg",
    "menzza-192.png",
    "menzza-512.png",
    "menzza-apple.png",
    "menzza-maskable.png",
).map { File(webRoot, it) }.filter { it.isFile }

val bundledVendorFiles = listOf(
    "leaflet.css",
    "leaflet.js",
    "manrope.css",
    "manrope-latin.woff2",
    "manrope-latin-ext.woff2",
).map { File(File(webRoot, "vendor"), it) }.filter { it.isFile }

val syncWebAssets = tasks.register<SyncWebAssetsTask>("syncWebAssets") {
    webFiles.from(bundledWebFiles)
    vendorFiles.from(bundledVendorFiles)
}

val syncAppIcon = tasks.register<SyncAppIconTask>("syncAppIcon") {
    iconFile.set(File(webRoot, "menzza-512.png"))
    bowlSvgFile.set(File(webRoot, "bowl.svg"))
}

android {
    namespace = "rs.menzza.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "rs.menzza.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 12
        versionName = "1.0.2"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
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
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(
            syncWebAssets,
            SyncWebAssetsTask::outputDir,
        )
        variant.sources.res?.addGeneratedSourceDirectory(
            syncAppIcon,
            SyncAppIconTask::outputDir,
        )
    }
}

dependencies {
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
    testImplementation("junit:junit:4.13.2")
}
