package com.kolmangrains.app

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.LruCache
import android.widget.Toast
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.lifecycle.ViewModel
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.compose.viewModel
import com.kolmangrains.core.ApiException
import com.kolmangrains.core.Loaded
import com.kolmangrains.core.await
import com.kolmangrains.core.time
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.Cache
import okhttp3.CacheControl
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.IOException
import java.time.Instant

/* ── State ───────────────────────────────────────────────────────────── */
sealed interface Load<out T> { data object Busy : Load<Nothing>; data class Failed(val message: String, val offline: Boolean) : Load<Nothing>; data class Ready<T>(val value: T) : Load<T> }

/** Loads one screen's data and reloads it whenever the screen comes back. Old data stays visible meanwhile. */
class LoadModel<T>(private val source: suspend () -> T) : ViewModel() {
    var state by mutableStateOf<Load<T>>(Load.Busy); private set
    var refreshing by mutableStateOf(false); private set
    private var job: Job? = null
    fun refresh(shown: Boolean = false) {
        job?.cancel(); refreshing = shown
        job = viewModelScope.launch {
            try { state = Load.Ready(source()) } catch (e: ApiException) { if (state !is Load.Ready || !e.offline) state = Load.Failed(e.message.orEmpty(), e.offline) } finally { refreshing = false }
        }
    }
}
@Composable fun <T> loadModel(key: String, source: suspend () -> T): LoadModel<T> {
    val m = viewModel<LoadModel<T>>(key = key) { LoadModel(source) }
    LifecycleResumeEffect(key) { m.refresh(); onPauseOrDispose { } }
    return m
}
/** One thing the person asked for. Survives rotation, and cannot be started twice. */
class ActionModel : ViewModel() {
    var busy by mutableStateOf(false); private set
    var error by mutableStateOf<String?>(null)
    var fields by mutableStateOf<Map<String, String>>(emptyMap())
    var done by mutableStateOf<Any?>(null)
    fun run(block: suspend () -> Any?) {
        if (busy) return; busy = true; error = null; fields = emptyMap()
        viewModelScope.launch {
            try { done = block() ?: Unit } catch (e: CancellationException) { throw e } catch (e: ApiException) { error = e.message; fields = e.fields } catch (e: IOException) { error = "This file could not be read or saved." } finally { busy = false }
        }
    }
}
@Composable fun action(key: String, onDone: (Any) -> Unit): ActionModel { val m = viewModel<ActionModel>(key = "action-$key"); LaunchedEffect(m.done) { m.done?.let { m.done = null; onDone(it) } }; return m }

/* ── Layout ──────────────────────────────────────────────────────────── */
val Edge = PaddingValues(horizontal = 20.dp, vertical = 16.dp)
@Composable fun Top(title: String, back: (() -> Unit)?, actions: @Composable () -> Unit = {}) = Column {
    Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(start = if (back == null) 20.dp else 4.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        if (back != null) IconButton(back) { Icon(painterResource(R.drawable.ic_back), "Back") }
        Text(title, Modifier.weight(1f).semantics { heading() }, style = MaterialTheme.typography.titleLarge, maxLines = 2); actions()
    }
    HorizontalDivider(color = Line)
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable fun <T> Loading(m: LoadModel<T>, content: LazyListScope.(T) -> Unit) {
    PullToRefreshBox(m.refreshing, { m.refresh(true) }, Modifier.fillMaxSize()) {
        when (val s = m.state) {
            Load.Busy -> Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator(Modifier.semantics { liveRegion = LiveRegionMode.Polite }) }
            is Load.Failed -> LazyColumn(Modifier.fillMaxSize(), contentPadding = Edge) { item { Empty(if (s.offline) "No connection" else "This did not load", s.message, "Try again") { m.refresh(true) } } }
            is Load.Ready -> LazyColumn(Modifier.fillMaxSize().imePadding(), contentPadding = Edge, verticalArrangement = Arrangement.spacedBy(14.dp)) { content(s.value) }
        }
    }
}
fun LazyListScope.saved(l: Loaded<*>) { if (l.stale) item { Note("No connection. This copy was saved ${time(Instant.ofEpochMilli(l.savedAt).toString())}.") } }
@Composable fun Empty(title: String, text: String, button: String? = null, onClick: () -> Unit = {}) = Column(Modifier.fillMaxWidth().padding(vertical = 32.dp), Arrangement.spacedBy(10.dp)) {
    Text(title, Modifier.semantics { heading() }, style = MaterialTheme.typography.headlineSmall); Text(text, color = InkSoft); if (button != null) Primary(button, onClick = onClick)
}
@Composable fun Note(text: String, bad: Boolean = false) = Text(text, Modifier.fillMaxWidth().background(if (bad) Color(0xFFFBEAE9) else Tint, MaterialTheme.shapes.small).padding(14.dp).semantics { liveRegion = LiveRegionMode.Polite }, color = if (bad) Bad else GreenDeep, style = MaterialTheme.typography.bodyMedium)
@Composable fun H2(text: String) = Text(text, Modifier.padding(top = 10.dp).semantics { heading() }, style = MaterialTheme.typography.headlineSmall)
@Composable fun Chip(status: String) = com.kolmangrains.core.words(status).let { Text(it, Modifier.background(Tint, MaterialTheme.shapes.extraSmall).padding(horizontal = 8.dp, vertical = 3.dp), color = GreenDeep, style = MaterialTheme.typography.labelMedium) }
@Composable fun Item(title: String, detail: String = "", side: String = "", status: String? = null, onClick: (() -> Unit)? = null) = Column(Modifier.fillMaxWidth().let { if (onClick == null) it else it.clickable(role = Role.Button, onClick = onClick) }) {
    Row(Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(vertical = 10.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f), Arrangement.spacedBy(4.dp)) { Text(title, style = MaterialTheme.typography.titleMedium); if (detail.isNotEmpty()) Text(detail, color = InkSoft, style = MaterialTheme.typography.bodySmall); if (status != null) Chip(status) }
        if (side.isNotEmpty()) Text(side, style = MaterialTheme.typography.titleSmall)
        if (onClick != null) Icon(painterResource(R.drawable.ic_next), null, Modifier.size(18.dp), tint = OrangeInk)
    }
    HorizontalDivider(color = Line)
}
@Composable fun Facts(rows: List<Pair<String, String?>>) = Column(Modifier.fillMaxWidth()) { for ((k, v) in rows) if (!v.isNullOrBlank()) { Row(Modifier.fillMaxWidth().padding(vertical = 9.dp), Arrangement.spacedBy(14.dp)) { Text(k, Modifier.weight(0.4f), color = InkSoft, style = MaterialTheme.typography.bodyMedium); Text(v, Modifier.weight(0.6f), style = MaterialTheme.typography.bodyMedium) }; HorizontalDivider(color = Line) } }

/* ── Controls ────────────────────────────────────────────────────────── */
@Composable fun Primary(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) = Button(onClick, modifier.heightIn(min = 50.dp), enabled, shape = MaterialTheme.shapes.small, colors = ButtonDefaults.buttonColors(containerColor = Green)) { Text(text, style = MaterialTheme.typography.labelLarge) }
@Composable fun Accent(text: String, modifier: Modifier = Modifier, onClick: () -> Unit) = Button(onClick, modifier.heightIn(min = 50.dp), shape = MaterialTheme.shapes.small, colors = ButtonDefaults.buttonColors(containerColor = Orange, contentColor = Ink)) { Text(text, style = MaterialTheme.typography.labelLarge) }
@Composable fun Secondary(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) = OutlinedButton(onClick, modifier.heightIn(min = 50.dp), enabled, shape = MaterialTheme.shapes.small) { Text(text, style = MaterialTheme.typography.labelLarge) }
@Composable fun Submit(text: String, m: ActionModel, onClick: () -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { m.error?.let { Note(it, bad = true) }; Primary(if (m.busy) "Please wait" else text, Modifier.fillMaxWidth(), !m.busy, onClick) }
@Composable fun Field(label: String, value: String, onChange: (String) -> Unit, error: String? = null, hint: String? = null, type: KeyboardType = KeyboardType.Text, secret: Boolean = false, lines: Int = 1) {
    var show by remember { mutableStateOf(false) }
    OutlinedTextField(value, onChange, Modifier.fillMaxWidth(), label = { Text(label) }, isError = error != null, supportingText = (error ?: hint)?.let { { Text(it) } }, singleLine = lines == 1, minLines = lines, shape = MaterialTheme.shapes.small,
        keyboardOptions = KeyboardOptions(keyboardType = if (secret) KeyboardType.Password else type), visualTransformation = if (secret && !show) PasswordVisualTransformation() else VisualTransformation.None, trailingIcon = if (secret) { { TextButton({ show = !show }) { Text(if (show) "Hide" else "Show") } } } else null)
}
@OptIn(ExperimentalMaterial3Api::class)
@Composable fun Choice(label: String, value: String, options: List<Pair<String, String>>, error: String? = null, onChange: (String) -> Unit) {
    var open by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(open, { open = it }) {
        OutlinedTextField(options.firstOrNull { it.first == value }?.second ?: "", {}, Modifier.fillMaxWidth().menuAnchor(MenuAnchorType.PrimaryNotEditable), readOnly = true, label = { Text(label) }, isError = error != null, supportingText = error?.let { { Text(it) } }, trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(open) }, shape = MaterialTheme.shapes.small)
        ExposedDropdownMenu(open, { open = false }) { for ((k, v) in options) DropdownMenuItem({ Text(v) }, { onChange(k); open = false }) }
    }
}
@Composable fun Ask(title: String, text: String, yes: String, onNo: () -> Unit, content: (@Composable ColumnScope.() -> Unit)? = null, onYes: () -> Unit) = AlertDialog(onNo, { TextButton(onYes) { Text(yes) } }, dismissButton = { TextButton(onNo) { Text("Cancel") } }, title = { Text(title, style = MaterialTheme.typography.headlineSmall) }, text = { Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { if (text.isNotEmpty()) Text(text); content?.invoke(this) } }, shape = MaterialTheme.shapes.extraLarge)
@Composable fun text(initial: String = "") = rememberSaveable { mutableStateOf(initial) }

/* ── Pictures and files ──────────────────────────────────────────────── */
object Pictures {
    private val memory = object : LruCache<String, ImageBitmap>(24 * 1024 * 1024) { override fun sizeOf(key: String, value: ImageBitmap) = value.width * value.height * 4 }
    @Volatile private var http: OkHttpClient? = null
    private fun client(c: Context) = http ?: synchronized(this) { http ?: OkHttpClient.Builder().cache(Cache(File(c.cacheDir, "pictures"), 40L * 1024 * 1024)).build().also { http = it } }
    suspend fun get(c: Context, url: String): ImageBitmap? = memory[url] ?: withContext(Dispatchers.IO) {
        suspend fun load(control: CacheControl?) = client(c).newCall(Request.Builder().url(url).apply { control?.let { cacheControl(it) } }.build()).await().use { r -> if (r.isSuccessful) r.body?.bytes() else null }
        val bytes = try { load(null) } catch (_: IOException) { try { load(CacheControl.FORCE_CACHE) } catch (_: IOException) { null } } ?: return@withContext null
        val size = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(bytes, 0, bytes.size, size); var sample = 1; while (size.outWidth / (sample * 2) >= 900) sample *= 2
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })?.asImageBitmap()?.also { memory.put(url, it) }
    }
}
@Composable fun Picture(path: String?, alt: String?, modifier: Modifier = Modifier) {
    val context = LocalContext.current; val url = path?.let { if (it.startsWith("https://")) it else context.app.kolman.api.base + it }
    var image by remember(url) { mutableStateOf<ImageBitmap?>(null) }; LaunchedEffect(url) { image = url?.let { Pictures.get(context, it) } }
    Box(modifier.fillMaxWidth().aspectRatio(1.6f).background(Tint, MaterialTheme.shapes.small), Alignment.Center) { image?.let { Image(it, alt?.ifBlank { null }, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) } ?: Icon(painterResource(R.drawable.ic_grain), null, Modifier.size(40.dp), tint = Green) }
}
/** Writes to the app's private cache, opens it in a viewer the person chooses, and removes it at the next start. */
suspend fun openFile(c: Context, name: String, mime: String, bytes: ByteArray) {
    val f = withContext(Dispatchers.IO) { File(c.cacheDir, "opened").apply { mkdirs() }.resolve(name.replace(Regex("[^\\w. -]"), "_").take(80)).apply { writeBytes(bytes) } }
    view(c, Intent(Intent.ACTION_VIEW).setDataAndType(FileProvider.getUriForFile(c, "${c.packageName}.files", f), mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION), "No app on this phone can open this file.")
}
fun openWeb(c: Context, url: String) { if (url.startsWith("https://")) view(c, Intent(Intent.ACTION_VIEW, Uri.parse(url)), "No browser found.") }
fun view(c: Context, intent: Intent, missing: String) { try { c.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: ActivityNotFoundException) { Toast.makeText(c, missing, Toast.LENGTH_LONG).show() } }
fun toast(c: Context, text: String) = Toast.makeText(c, text, Toast.LENGTH_LONG).show()
@Composable fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) = Column(modifier.fillMaxWidth().border(1.dp, Line, MaterialTheme.shapes.small).padding(16.dp).widthIn(max = 700.dp), Arrangement.spacedBy(8.dp), content = content)
