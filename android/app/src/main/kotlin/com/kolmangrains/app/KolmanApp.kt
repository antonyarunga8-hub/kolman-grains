package com.kolmangrains.app

import android.Manifest
import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.kolmangrains.core.ApiException
import com.kolmangrains.core.Kolman
import com.kolmangrains.core.Store
import java.io.File
import java.security.GeneralSecurityException
import java.security.KeyStore
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

open class KolmanApp : Application() {
    protected open val server get() = BuildConfig.SERVER
    protected open fun secure(): Store = SecureStore(this)
    val kolman by lazy { Kolman(server, "KolmanGrains-Android/${BuildConfig.VERSION_NAME}", secure(), PlainStore(this)) }
    val settings by lazy { getSharedPreferences("settings", MODE_PRIVATE) }

    override fun onCreate() {
        super.onCreate()
        File(cacheDir, "opened").deleteRecursively()                      // documents opened last time
        getSystemService(NotificationManager::class.java).createNotificationChannel(NotificationChannel("updates", getString(R.string.channel_updates), NotificationManager.IMPORTANCE_DEFAULT).apply { description = getString(R.string.channel_updates_about) })
        schedule()
    }
    var alerts: Boolean
        get() = settings.getBoolean("alerts", false)
        set(on) { settings.edit { putBoolean("alerts", on) }; schedule() }

    /** Looks for new notices about once an hour while alerts are on. There is no push service. */
    private fun schedule() {
        val work = WorkManager.getInstance(this)
        if (alerts) work.enqueueUniquePeriodicWork("notices", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<NoticeWorker>(1, TimeUnit.HOURS).setConstraints(ONLINE).build())
        else work.cancelUniqueWork("notices")
    }
    /** Sends waiting enquiries as soon as the phone has a connection, even if the app is closed. */
    fun sendWhenOnline() = WorkManager.getInstance(this).enqueueUniqueWork("outbox", ExistingWorkPolicy.REPLACE, OneTimeWorkRequestBuilder<OutboxWorker>().setConstraints(ONLINE).build())

    private companion object { val ONLINE = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build() }
}
val Context.app get() = applicationContext as KolmanApp

class OutboxWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    /* A refused enquiry is not retried for ever: the app shows it so that the person can deal with it. */
    override suspend fun doWork() = if (applicationContext.app.kolman.flush() || runAttemptCount >= 8) Result.success() else Result.retry()
}
class NoticeWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        val app = applicationContext.app; if (app.kolman.user.value == null) return Result.success()
        val news = try { app.kolman.notices() } catch (e: ApiException) { return if (e.offline) Result.retry() else Result.success() }
        val last = app.settings.getInt("last_notice", 0); val fresh = news.rows.filter { it.id > last && it.readAt == null }
        news.rows.maxOfOrNull { it.id }?.let { app.settings.edit { putInt("last_notice", it) } }
        if (fresh.isEmpty() || (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(app, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)) return Result.success()
        val open = PendingIntent.getActivity(app, 0, Intent(app, MainActivity::class.java).putExtra("open", "notices").addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val text = if (fresh.size == 1) fresh[0].title else "${fresh.size} new updates"
        // Only the title is shown, and the lock screen hides even that when the phone is set to hide private content.
        NotificationManagerCompat.from(app).notify(1, NotificationCompat.Builder(app, "updates").setSmallIcon(R.drawable.ic_grain).setColor(app.getColor(R.color.green)).setContentTitle(app.getString(R.string.app_name)).setContentText(text).setVisibility(NotificationCompat.VISIBILITY_PRIVATE).setContentIntent(open).setAutoCancel(true).build())
        return Result.success()
    }
}

/** Public website content only. */
class PlainStore(context: Context) : Store {
    private val dir = File(context.filesDir, "library").apply { mkdirs() }
    private fun file(key: String) = File(dir, Base64.encodeToString(key.toByteArray(), Base64.URL_SAFE or Base64.NO_WRAP))
    override fun read(key: String) = file(key).takeIf { it.exists() }?.readText()
    override fun write(key: String, value: String?) { if (value == null) file(key).delete() else { val t = File(dir, "tmp-${System.nanoTime()}"); t.writeText(value); t.renameTo(file(key)) } }
}
/** Encrypted with a key that the phone's keystore holds and never gives out. Kept out of backups. */
class SecureStore(context: Context) : Store {
    private val prefs = context.getSharedPreferences("secure", Context.MODE_PRIVATE)
    private val key: SecretKey by lazy {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(ALIAS, null) as? SecretKey) ?: KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build()) }.generateKey()
    }
    override fun read(key: String): String? {
        val raw = prefs.getString(key, null)?.let { Base64.decode(it, Base64.NO_WRAP) } ?: return null
        return try { Cipher.getInstance(MODE).run { init(Cipher.DECRYPT_MODE, this@SecureStore.key, GCMParameterSpec(128, raw, 0, 12)); updateAAD(key.toByteArray()); String(doFinal(raw, 12, raw.size - 12)) } } catch (_: GeneralSecurityException) { prefs.edit { remove(key) }; null }     // key lost, for example after a restore: sign in again
    }
    override fun write(key: String, value: String?) {
        if (value == null) return prefs.edit(commit = true) { remove(key) }
        val c = Cipher.getInstance(MODE).apply { init(Cipher.ENCRYPT_MODE, this@SecureStore.key); updateAAD(key.toByteArray()) }
        prefs.edit(commit = true) { putString(key, Base64.encodeToString(c.iv + c.doFinal(value.toByteArray()), Base64.NO_WRAP)) }
    }
    private companion object { const val ALIAS = "kolman"; const val MODE = "AES/GCM/NoPadding" }
}
