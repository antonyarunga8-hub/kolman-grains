package com.kolmangrains.app

import android.content.Intent
import android.net.Uri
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

/* Staff screens. They are drawn from what the server says this role may see and do. */

private val SECTIONS = listOf("leads", "enquiries", "customers", "tasks", "tickets", "quotations", "orders", "products", "sourcing_requests", "purchase_orders", "suppliers", "campaigns", "calendar_entries")
@Composable fun WorkScreen(nav: Nav) = Column {
    val user by nav.k.user.collectAsStateWithLifecycle(); val m = loadModel("work-${user?.id}") { Triple(nav.k.dashboard(), nav.k.meta(), nav.k.notices().unread) }; AccountTop(nav, "Work", (m.state as? Load.Ready)?.value?.third ?: 0); val done = action("task") { m.refresh() }
    Loading(m) { (d, meta, _) ->
        item { Text("Hello, ${user?.name?.substringBefore(' ').orEmpty()}", style = MaterialTheme.typography.headlineLarge); Text(user?.roleName.orEmpty(), color = InkSoft) }
        done.error?.let { item { Note(it, true) } }
        if (d.approvals.isNotEmpty()) { item { H2("Waiting for your approval") }; items(d.approvals) { a -> Item(a.title, a.label) { nav.link(a.link) } } }
        if (d.followUps.isNotEmpty()) { item { H2("Follow up today") }; items(d.followUps, { "f${it.id}" }) { f -> Item(f.title, "${f.reference}, due ${day(f.on)}") { nav.link("leads/${f.id}") } } }
        item { H2("Your tasks") }; if (d.work.isEmpty()) item { Text("No open tasks.", color = InkSoft) }
        items(d.work, { "t${it.id}" }) { t -> Row(verticalAlignment = Alignment.CenterVertically) { Column(Modifier.weight(1f)) { Item(t.title, listOfNotNull(t.dueOn?.let { "Due ${day(it)}" }, t.priority.takeIf { it != "normal" }?.let { "${words(it)} priority" }).joinToString(", ")) { nav.link("tasks/${t.id}") } }; TextButton({ done.run { nav.k.update("tasks", t.id, "status" to "done") } }, enabled = !done.busy) { Text("Done") } } }
        if (d.cards.isNotEmpty()) { item { H2("At a glance") }; items(d.cards) { c -> Item(c.label, side = "${c.value}") { nav.link(c.link) } } }
        item { H2("Records") }; items(SECTIONS.filter { it in meta.resources }, { it }) { key -> Item(meta.resources.getValue(key).label) { nav.to("records/$key") } }
    }
}
@Composable fun RecordsScreen(nav: Nav, key: String, filter: String) = Column {
    val filters = remember(filter) { filter.split('&').filter { '=' in it }.associate { Uri.decode(it.substringBefore('=')) to Uri.decode(it.substringAfter('=')) } }; var search by text(); var asked by text(); var pages by rememberSaveable { mutableStateOf(1) }
    val m = loadModel("records-$key-$filter") { val info = nav.k.meta().resources[key] ?: throw ApiException(403, "Your role cannot see these records."); val first = nav.k.records(key, asked, filters); info to Rows(first.rows + (2..pages).flatMap { nav.k.records(key, asked, filters, it).rows }, first.total) }
    Top((m.state as? Load.Ready)?.value?.first?.label ?: "Records", nav.back)
    Loading(m) { (info, r) ->
        if (info.searchable) item { Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) { Column(Modifier.weight(1f)) { Field("Search", search, { search = it }) }; Secondary("Find") { asked = search.trim(); pages = 1; m.refresh(true) } } }
        if (r.rows.isEmpty()) item { Empty("Nothing here", if (asked.isEmpty() && filters.isEmpty()) "There are no records yet." else "No record matches.") }
        items(r.rows) { row -> val title = row.text(info.title).orEmpty(); val status = listOf("stage_id_label", "status", "verification").firstNotNullOfOrNull { row.text(it) }; val detail = listOf("reference", "name", "title", "customer_id_label", "supplier_id_label", "contact_name", "owner_id_label", "assignee_id_label").mapNotNull { row.text(it) }.filter { it != title }.distinct().take(2).joinToString(", "); val total = row.text("total")?.toDoubleOrNull()?.let { t -> row.text("currency")?.let { money(t, it) } }.orEmpty(); Item(title, detail, total, status) { nav.to("record/$key/${row.text("id")}") } }
        if (r.rows.size < r.total) item { Secondary("Show more", Modifier.fillMaxWidth()) { pages += 1; m.refresh(true) } }
    }
}
private data class Open(val info: ResourceInfo, val row: com.kolmangrains.core.Row, val notes: List<com.kolmangrains.core.Row>, val talk: List<com.kolmangrains.core.Row>, val stages: List<com.kolmangrains.core.Row>)
private val HIDDEN = setOf("id", "updated_at", "created_at", "stage_id", "status", "customer_type_id")
@Composable fun RecordScreen(nav: Nav, key: String, id: Int) = Column {
    val context = LocalContext.current; val me by nav.k.user.collectAsStateWithLifecycle()
    val m = loadModel("record-$key-$id") { val info = nav.k.meta().resources[key] ?: throw ApiException(403, "Your role cannot see this record."); Open(info, nav.k.record(key, id), if (info.notes) nav.k.notes(key, id) else emptyList(), if (key == "tickets") nav.k.conversation(id) else emptyList(), if (key == "leads") nav.k.records("pipeline_stages", filter = mapOf("is_active" to "true")).rows else emptyList()) }
    val a = action("record-$key-$id") { toast(context, "Saved."); m.refresh() }; var asking by remember { mutableStateOf<RecordAction?>(null) }; var lost by remember { mutableStateOf<String?>(null) }; Top((m.state as? Load.Ready)?.value?.info?.one ?: "Record", nav.back)
    Loading(m) { o -> val row = o.row; val f = o.info.fields.associateBy { it.name }
        item { Text(row.text(o.info.title).orEmpty(), Modifier.padding(bottom = 8.dp), style = MaterialTheme.typography.headlineMedium); (row.text("stage_id_label") ?: row.text("status") ?: row.text("verification"))?.let { Chip(it) } }
        a.error?.let { item { Note(it, true) } }
        val phone = row.text("phone"); val email = row.text("email"); if (phone != null || email != null) item { Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { if (phone != null) Secondary("Call", Modifier.weight(1f)) { view(context, Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", phone, null)), "This device cannot make calls.") }; if (email != null) Secondary("Email", Modifier.weight(1f)) { view(context, Intent(Intent.ACTION_SENDTO, Uri.fromParts("mailto", email, null)), "No email app found.") } } }
        if (o.stages.isNotEmpty() && o.info.edit) item { Choice("Stage", row.text("stage_id").orEmpty(), o.stages.map { it.text("id").orEmpty() to it.text("name").orEmpty() }) { s -> if (s != row.text("stage_id")) { if (o.stages.first { it.text("id") == s }.text("kind") == "lost") lost = s else a.run { nav.k.update(key, id, "stage_id" to s.toInt()) } } } }
        val holder = listOf("owner_id", "assignee_id").firstOrNull { it in f && f[it]?.readonly == false }; if (holder != null && o.info.edit && row["_locked"].asText() == null && row.text(holder) != me?.id?.toString()) item { Secondary("Assign to me", Modifier.fillMaxWidth(), !a.busy) { a.run { nav.k.update(key, id, holder to me!!.id) } } }
        val steps = nav.k.actions(row); if (steps.isNotEmpty()) item { Column(verticalArrangement = Arrangement.spacedBy(8.dp)) { for (s in steps) Secondary(s.label, Modifier.fillMaxWidth(), !a.busy) { asking = s } } }
        item { Facts(o.info.fields.filter { it.name !in HIDDEN && it.name != o.info.title && it.type != "json" }.map { x -> label(x.name) to (row.text("${x.name}_label") ?: if (x.ref != null) null else row.text(x.name))?.let { v -> when (x.type) { "date" -> day(v); "datetime" -> time(v); "bool" -> if (v == "true") "Yes" else "No"; "enum" -> words(v); "numeric", "number" -> v.toDoubleOrNull()?.let(::number) ?: v; else -> v } } } + ("Created" to time(row.text("created_at")))) }
        if (key == "tickets") { item { H2("Conversation") }; items(o.talk) { t -> val internal = t.text("is_internal") == "true"; Bubble(t.text("body").orEmpty(), "${t.text("user_id_label") ?: "Customer"}, ${time(t.text("created_at"))}${if (internal) ". Internal note" else ""}", t.text("user_id") == me?.id?.toString(), internal) }; if (me?.can("support.write") == true && row.text("status") != "closed") item { Write("Reply to customer", "Send reply", "Save as internal note", a) { t, second -> nav.k.answer(id, t, second) } } }
        if (o.info.notes) { item { H2("Notes") }; items(o.notes) { n -> Bubble(n.text("body").orEmpty(), "${n.text("user_id_label") ?: "Unknown"}, ${time(n.text("created_at"))}", false) }; item { Write("Add a note", "Save note", null, a) { t, _ -> nav.k.addNote(key, id, t) } } }
        asking?.let { s -> item { ActionDialog(s, { asking = null }) { v -> asking = null; a.run { nav.k.act(key, id, s.name, v) } } } }
        lost?.let { s -> item { var why by remember { mutableStateOf("") }; Ask("Why was this lead lost?", "", "Mark as lost", { lost = null }, { Field("Reason", why, { why = it }, lines = 2) }) { lost = null; a.run { nav.k.update(key, id, "stage_id" to s.toInt(), "lost_reason" to why) } } } }
    }
}
@Composable private fun Write(label: String, first: String, second: String?, a: ActionModel, save: suspend (String, Boolean) -> Unit) = Column(verticalArrangement = Arrangement.spacedBy(10.dp)) { var t by text(); val run = { b: Boolean -> if (t.isNotBlank()) { val body = t; t = ""; a.run { try { save(body, b) } catch (e: ApiException) { t = body; throw e } } } }; Field(label, t, { t = it }, lines = 3); Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) { Primary(first, enabled = !a.busy) { run(false) }; if (second != null) Secondary(second, enabled = !a.busy) { run(true) } } }
@Composable private fun ActionDialog(s: RecordAction, close: () -> Unit, run: (Map<String, String>) -> Unit) {
    val values = remember(s) { androidx.compose.runtime.mutableStateMapOf<String, String>() }; var wrong by remember { mutableStateOf(false) }
    Ask(s.label, s.confirm.orEmpty(), s.label, close, if (s.fields.isEmpty()) null else { { for (f in s.fields) { val bad = if (wrong && f.required && values[f.name].isNullOrBlank()) "This field is required." else null; if (f.options != null) Choice(f.label, values[f.name].orEmpty(), f.options!!.map { it to words(it) }, bad) { values[f.name] = it } else { Text(f.label); Field(if (f.type == "date") "YYYY-MM-DD" else if (f.required) "Required" else "Optional", values[f.name].orEmpty(), { values[f.name] = it }, bad, lines = if (f.type == "longtext") 3 else 1) } } } }) { if (s.fields.any { it.required && values[it.name].isNullOrBlank() }) wrong = true else run(values.filterValues { it.isNotBlank() }) }
}
