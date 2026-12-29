package com.kolmangrains.app

import android.Manifest
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.Switch
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import java.io.ByteArrayOutputStream
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kolmangrains.core.*

/* Accounts and the customer area. */

@Composable private fun FormPage(title: String, back: (() -> Unit)?, content: @Composable androidx.compose.foundation.layout.ColumnScope.() -> Unit) = Column { Top(title, back); Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(Edge), Arrangement.spacedBy(12.dp), content = content) }
@Composable fun SignInScreen(nav: Nav) {
    var email by text(); var password by remember { mutableStateOf("") }; val m = action("signin") { nav.reset("home"); nav.tab("account") }
    FormPage("Account", null) {
        Text("Sign in", style = MaterialTheme.typography.headlineLarge); Text("Follow your enquiries, quotations, orders and support requests.", color = InkSoft)
        Field("Email", email, { email = it }, type = KeyboardType.Email); Field("Password", password, { password = it }, secret = true); Submit("Sign in", m) { m.run { nav.k.signIn(email, password) } }
        TextButton({ nav.to("forgot") }) { Text("Forgot your password?") }; TextButton({ nav.to("register") }) { Text("Create an account") }
    }
}
@Composable fun RegisterScreen(nav: Nav) {
    var name by text(); var email by text(); var phone by text(); var sent by rememberSaveable { mutableStateOf<String?>(null) }; val m = action("register") { sent = it as String }
    FormPage("Create an account", nav.back) { sent?.let { Empty("Check your email", "$it Open the link to choose a password, then sign in here.", "Back to sign in", nav.back); return@FormPage }
        Field("Name", name, { name = it }, m.fields["name"]); Field("Email", email, { email = it }, m.fields["email"], type = KeyboardType.Email); Field("Phone (optional)", phone, { phone = it }, type = KeyboardType.Phone); Submit("Create account", m) { m.run { nav.k.register(name, email, phone) } } }
}
@Composable fun ForgotScreen(nav: Nav) {
    var email by text(); var sent by rememberSaveable { mutableStateOf<String?>(null) }; val m = action("forgot") { sent = it as String }
    FormPage("Reset your password", nav.back) { sent?.let { Empty("Check your email", it, "Back to sign in", nav.back); return@FormPage }; Field("Email", email, { email = it }, m.fields["email"], type = KeyboardType.Email); Submit("Send link", m) { m.run { nav.k.forgot(email) } } }
}

@Composable fun AccountTop(nav: Nav, title: String, unread: Int) = Top(title, null) { IconButton({ nav.to("notices") }) { Icon(painterResource(R.drawable.ic_bell), if (unread == 0) "Notices" else "Notices, $unread unread", tint = if (unread == 0) Ink else OrangeInk) }; TextButton({ nav.to("settings") }) { Text("Settings") } }
@Composable fun AccountScreen(nav: Nav) = Column {
    val user by nav.k.user.collectAsStateWithLifecycle(); val m = loadModel("account-${user?.id}") { nav.k.summary() to nav.k.notices().unread }; AccountTop(nav, "Account", (m.state as? Load.Ready)?.value?.second ?: 0)
    Loading(m) { (s, _) ->
        item { Text("Hello, ${user?.name?.substringBefore(' ').orEmpty()}", style = MaterialTheme.typography.headlineLarge) }
        if (s.quotationsWaiting > 0) item { Note(if (s.quotationsWaiting == 1) "A quotation is waiting for your answer." else "${s.quotationsWaiting} quotations are waiting for your answer.") }
        item { Item("Quotations", side = if (s.quotationsWaiting > 0) "${s.quotationsWaiting} waiting" else "") { nav.to("quotations") }; Item("Orders", side = if (s.openOrders > 0) "${s.openOrders} open" else "") { nav.to("orders") }; Item("Support", side = if (s.openTickets > 0) "${s.openTickets} open" else "") { nav.to("tickets") }; Item("Enquiries", side = if (s.enquiries > 0) "${s.enquiries}" else "") { nav.to("enquiries") }; Item("Documents") { nav.to("documents") } }
        item { Accent("Request a quotation", Modifier.fillMaxWidth()) { nav.to("enquiry?subject=${Uri.encode("Request a quote")}") } }
    }
}
private fun state(status: String) = if (status == "sent") "waiting for you" else status
@Composable fun QuotationsScreen(nav: Nav) = Column { Top("Quotations", nav.back); Loading(loadModel("quotations") { nav.k.quotations() }) { rows -> if (rows.isEmpty()) item { Empty("No quotations yet", "They appear here when we send you one.", "Request a quotation") { nav.to("enquiry?subject=${Uri.encode("Request a quote")}") } }; items(rows, { it.id }) { q -> Item(q.reference + if (q.revision > 1) ", revision ${q.revision}" else "", if (q.validUntil != null) "Valid until ${day(q.validUntil)}" else "", money(q.total, q.currency), state(q.status)) { nav.to("quotations/${q.id}") } } } }
@Composable private fun Lines(items: List<Line>, currency: String) = Column { H2("Items"); for (i in items) Item(i.description, "${number(i.quantity)} ${i.unit.orEmpty()} at ${money(i.unitPrice, currency)}".replace("  ", " "), money(i.quantity * i.unitPrice, currency)) }
@Composable fun QuotationScreen(nav: Nav, id: Int) = Column {
    val context = LocalContext.current; Top("Quotation", nav.back); val m = loadModel("quotation-$id") { nav.k.quotation(id) }; var ask by remember { mutableStateOf<Boolean?>(null) }
    val d = action("decide-$id") { toast(context, if (it == true) "Quotation accepted. We will contact you about the order." else "Quotation declined."); m.refresh() }; val pdf = action("pdf-$id") { }
    Loading(m) { q ->
        item { Text(q.reference, style = MaterialTheme.typography.headlineLarge); Row(Modifier.padding(top = 8.dp), Arrangement.spacedBy(8.dp)) { Chip(state(q.status)); if (q.revision > 1) Chip("revision ${q.revision}") } }
        item { Text(money(q.total, q.currency), style = MaterialTheme.typography.headlineMedium) }
        if (q.status == "sent") item { Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { d.error?.let { Note(it, true) }; Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Primary("Accept", Modifier.weight(1f), !d.busy) { ask = true }; Secondary("Decline", Modifier.weight(1f), !d.busy) { ask = false } } } }
        item { Facts(listOf("Valid until" to day(q.validUntil), "Subtotal" to money(q.subtotal, q.currency), "Discount" to q.discount.takeIf { it > 0 }?.let { "${number(it)}%" }, (q.taxLabel ?: "Tax") to q.tax.takeIf { it > 0 }?.let { "${number(it)}%" })) }
        item { Lines(q.items, q.currency) }; q.terms?.let { item { H2("Terms"); Text(it) } }
        item { pdf.error?.let { Note(it, true) }; Secondary(if (pdf.busy) "Opening" else "Open PDF", enabled = !pdf.busy) { pdf.run { openFile(context, "${q.reference}.pdf", "application/pdf", nav.k.quotationPdf(id)) } } }
        ask?.let { yes -> item { Ask(if (yes) "Accept this quotation?" else "Decline this quotation?", if (yes) "${q.reference} for ${money(q.total, q.currency)}." else "You can ask us for a new one at any time.", if (yes) "Accept" else "Decline", { ask = null }) { ask = null; d.run { nav.k.decide(id, yes); yes } } } }
    }
}
@Composable fun OrdersScreen(nav: Nav) = Column { Top("Orders", nav.back); Loading(loadModel("orders") { nav.k.orders() }) { rows -> if (rows.isEmpty()) item { Empty("No orders yet", "An order starts when you accept a quotation.") }; items(rows, { it.id }) { o -> Item(o.reference, if (o.expectedOn != null) "Expected ${day(o.expectedOn)}" else "Placed ${day(o.createdAt)}", money(o.total, o.currency), o.status) { nav.to("orders/${o.id}") } } } }
@Composable fun OrderScreen(nav: Nav, id: Int) = Column { Top("Order", nav.back); Loading(loadModel("order-$id") { nav.k.order(id) }) { o ->
    item { Text(o.reference, Modifier.padding(bottom = 8.dp), style = MaterialTheme.typography.headlineLarge); Chip(o.status) }
    item { Facts(listOf("Total" to money(o.total, o.currency), "Placed" to day(o.createdAt), "Expected" to day(o.expectedOn), "Delivery address" to o.address)) }; item { Lines(o.items, o.currency) }
    if (o.shipments.isNotEmpty()) item { H2("Shipments"); for (s in o.shipments) Item(s.carrier ?: "Shipment", listOfNotNull(s.tracking?.let { "Tracking $it" }, s.dispatchedOn?.let { "Sent ${day(it)}" }, s.deliveredOn?.let { "Delivered ${day(it)}" }).joinToString(". "), status = s.status) }
} }
@Composable fun EnquiriesScreen(nav: Nav) = Column { Top("Enquiries", nav.back); val waiting by nav.k.waiting.collectAsStateWithLifecycle(); Loading(loadModel("enquiries") { nav.k.enquiries() }) { rows -> if (waiting > 0) item { OutboxNote(nav) }; if (rows.isEmpty()) item { Empty("No enquiries yet", "Ask us anything about drying, testing, storing or monitoring grain.", "Send an enquiry") { nav.to("enquiry") } }; items(rows, { it.id }) { e -> Item(listOfNotNull(e.subject, e.interest).joinToString(": ").ifEmpty { "Enquiry" }, "${e.reference}, ${day(e.createdAt)}\n${e.message.take(140)}", status = e.status) } } }
@Composable fun DocumentsScreen(nav: Nav) = Column { val context = LocalContext.current; val a = action("document") { }; Top("Documents", nav.back); Loading(loadModel("documents") { nav.k.documents() }) { rows -> if (rows.isEmpty()) item { Empty("No documents yet", "Files we share with you appear here.") }; a.error?.let { item { Note(it, true) } }; items(rows, { it.id }) { f -> Item(f.name, "${words(f.category)}, ${size(f.size)}, ${day(f.createdAt)}") { a.run { openFile(context, f.name, f.mime, nav.k.document(f.id)) } } } } }

@Composable fun TicketsScreen(nav: Nav) = Column { Top("Support", nav.back); Loading(loadModel("tickets") { nav.k.tickets() }) { rows -> item { Accent("Ask for support", Modifier.fillMaxWidth()) { nav.to("new_ticket") } }; if (rows.isEmpty()) item { Empty("No support requests", "Tell us if something is not working or you need help using it.") }; items(rows, { it.id }) { t -> Item(t.subject, "${t.reference}, updated ${day(t.updatedAt)}", status = t.status) { nav.to("tickets/${t.id}") } } } }
@Composable fun NewTicketScreen(nav: Nav) {
    var subject by text(); var category by text("other"); var description by text(); val m = action("new-ticket") { nav.replace("tickets/${(it as Ticket).id}") }
    FormPage("Ask for support", nav.back) { Field("Subject", subject, { subject = it }, m.fields["subject"]); Choice("About", category, TICKET_CATEGORIES.map { it to words(it) }, m.fields["category"]) { category = it }; Field("What do you need help with?", description, { description = it }, m.fields["description"], lines = 5); Text("You can add photos after sending.", color = InkSoft); Submit("Send request", m) { m.run { nav.k.openTicket(subject, category, description) } } }
}
@Composable fun Bubble(text: String, by: String, mine: Boolean, internal: Boolean = false) = Column(Modifier.fillMaxWidth().padding(start = if (mine) 32.dp else 0.dp, end = if (mine) 0.dp else 32.dp).background(if (internal) androidx.compose.ui.graphics.Color(0xFFFDEFE3) else if (mine) Tint else Paper, MaterialTheme.shapes.small).padding(14.dp), Arrangement.spacedBy(6.dp)) { Text(text); Text(by, color = InkSoft, style = MaterialTheme.typography.bodySmall) }
@Composable fun TicketScreen(nav: Nav, id: Int) = Column {
    val context = LocalContext.current; Top("Support request", nav.back); val m = loadModel("ticket-$id") { nav.k.ticket(id) }; var reply by text(); val send = action("reply-$id") { reply = ""; m.refresh() }; val file = action("file-$id") { toast(context, "File added."); m.refresh() }; val open = action("open-$id") { }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri -> if (uri != null) file.run { val (name, bytes) = readUpload(context, uri); nav.k.attach(id, name, bytes) } }
    Loading(m) { t ->
        item { Text(t.subject, Modifier.padding(bottom = 8.dp), style = MaterialTheme.typography.headlineMedium); Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) { Chip(t.status); Text(t.reference, color = InkSoft) } }
        item { Bubble(t.description, "You, ${time(t.createdAt)}", true) }; items(t.messages, { it.id }) { Bubble(it.body, "${if (it.mine) "You" else "Kolman Grains"}, ${time(it.createdAt)}", it.mine) }; t.resolution?.let { item { H2("How it was solved"); Text(it) } }
        if (t.status == "closed") item { Note("This request is closed. Open a new one if you need more help.") } else item { Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { Field("Your message", reply, { reply = it }, send.fields["body"], lines = 3); Submit("Send message", send) { send.run { nav.k.reply(id, reply) } } } }
        item { H2("Files"); (file.error ?: open.error)?.let { Note(it, true) }; for (f in t.files) Item(f.name, size(f.size)) { open.run { openFile(context, f.name, android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(f.name.substringAfterLast('.').lowercase()) ?: "*/*", nav.k.document(f.id)) } }; if (t.status != "closed") Secondary(if (file.busy) "Uploading" else "Add a photo or document", Modifier.padding(top = 10.dp), !file.busy) { pick.launch("*/*") } }
    }
}
/** Reads the chosen file. A photo over the limit is made smaller; anything else over it is refused by [Kolman.attach]. */
private suspend fun readUpload(c: Context, uri: Uri): Pair<String, ByteArray> = withContext(Dispatchers.IO) {
    val (name, length) = c.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { if (it.moveToFirst()) (it.getString(0) ?: "file") to it.getLong(1) else null } ?: ("file" to 0L); val image = c.contentResolver.getType(uri)?.startsWith("image/") == true
    if (length > 40L * 1024 * 1024 || (length > Kolman.MAX_FILE && !image)) throw ApiException(413, "This file is over 4 MB. Choose a smaller one.")
    val bytes = c.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: throw IOException()
    if (!image || bytes.size <= Kolman.MAX_FILE) return@withContext name to bytes
    val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(bytes, 0, bytes.size, o); var s = 1; while (maxOf(o.outWidth, o.outHeight) / s > 2400) s *= 2
    val b = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = s }) ?: throw IOException(); name.substringBeforeLast('.') + ".jpg" to ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.JPEG, 85, it) }.toByteArray()
}

@Composable fun NoticesScreen(nav: Nav) = Column {
    val m = loadModel("notices") { nav.k.notices() }; val a = action("read") { m.refresh() }; Top("Notices", nav.back) { if (((m.state as? Load.Ready)?.value?.unread ?: 0) > 0) TextButton({ a.run { nav.k.markRead() } }) { Text("Mark all read") } }
    Loading(m) { n -> if (n.rows.isEmpty()) item { Empty("Nothing new", "News about your quotations, orders and support requests appears here.") }; items(n.rows, { it.id }) { x -> Item(x.title, listOfNotNull(x.body, time(x.createdAt)).joinToString("\n"), if (x.readAt == null) "New" else "", onClick = x.link?.let { { nav.link(it) } }) } }
}
@Composable fun SettingsScreen(nav: Nav) = Column {
    val app = LocalContext.current.app; val user by nav.k.user.collectAsStateWithLifecycle(); val me = user ?: return@Column; Top("Settings", nav.back)
    val m = loadModel("settings-${me.id}") { (if (me.isCustomer) nav.k.profile() else null) to nav.k.devices() }; var alerts by remember { mutableStateOf(app.alerts) }; val allow = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { ok -> app.alerts = ok; alerts = ok; if (!ok) toast(app, "Allow notifications for Kolman Grains in the phone's settings.") }
    val out = action("signout") { }; val drop = action("drop") { m.refresh() }
    Loading(m) { (profile, devices) ->
        item { Text(me.name, style = MaterialTheme.typography.headlineMedium); Text("${me.email}${if (me.isCustomer) "" else ", ${me.roleName}"}", color = InkSoft) }
        if (profile != null) item { ProfileForm(nav, profile) }
        item { Toggle("Alerts on this phone", "Checks for news about once an hour.", alerts) { on -> if (on && Build.VERSION.SDK_INT >= 33) allow.launch(Manifest.permission.POST_NOTIFICATIONS) else { app.alerts = on; alerts = on } } }
        item { PasswordForm(nav) }
        item { H2("Signed-in devices"); drop.error?.let { Note(it, true) }; for (d in devices) Item(if (d.kind == "mobile") "Phone app" else "Web browser", "Last used ${time(d.lastSeen)}", if (d.current) "This phone" else "Sign out", onClick = if (d.current) null else { { drop.run { nav.k.signOutDevice(d.id) } } }) }
        item { Secondary(if (out.busy) "Signing out" else "Sign out", Modifier.fillMaxWidth(), !out.busy) { app.alerts = false; out.run { nav.k.signOut() } } }
        item { Text("Version ${BuildConfig.VERSION_NAME}", color = InkSoft, style = MaterialTheme.typography.bodySmall) }
    }
}
@Composable private fun Toggle(title: String, detail: String, on: Boolean, onChange: (Boolean) -> Unit) = Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Text(title, style = MaterialTheme.typography.titleMedium); Text(detail, color = InkSoft, style = MaterialTheme.typography.bodySmall) }; Switch(on, onChange, Modifier.semantics { contentDescription = title }) }
@Composable private fun ProfileForm(nav: Nav, p: Profile) = Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
    val context = LocalContext.current; var name by text(p.name); var phone by text(p.phone.orEmpty()); var country by text(p.country.orEmpty()); var region by text(p.region.orEmpty()); var news by rememberSaveable { mutableStateOf(p.marketingConsent) }; val a = action("profile") { toast(context, "Saved.") }
    H2("Your details"); Field("Name", name, { name = it }, a.fields["name"]); Field("Phone", phone, { phone = it }, a.fields["phone"], type = KeyboardType.Phone); Field("Country", country, { country = it }); Field("Region", region, { region = it }); Toggle("News from Kolman Grains", "Products and grain care, by email. You can change this at any time.", news) { news = it }
    Submit("Save details", a) { a.run { nav.k.saveProfile(Profile(name, phone = phone, country = country, region = region, marketingConsent = news)) } }
}
@Composable private fun PasswordForm(nav: Nav) = Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
    val context = LocalContext.current; var open by rememberSaveable { mutableStateOf(false) }; var old by remember { mutableStateOf("") }; var new by remember { mutableStateOf("") }; val a = action("password") { toast(context, it as String); old = ""; new = ""; open = false }
    if (!open) Secondary("Change password") { open = true } else { H2("Change password"); Field("Current password", old, { old = it }, a.fields["current"], secret = true); Field("New password", new, { new = it }, a.fields["password"], "At least 12 characters.", secret = true); Submit("Change password", a) { a.run { nav.k.changePassword(old, new) } } }
}
