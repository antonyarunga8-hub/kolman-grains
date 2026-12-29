package com.kolmangrains.core

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject

/* The API contract. Names match /api/v1/openapi.json. Unknown fields are ignored, so the server may add some. */

@Serializable data class User(
    val id: Int, val name: String, val email: String, val role: String,
    @SerialName("role_name") val roleName: String = "", val permissions: List<String> = emptyList(),
    @SerialName("customer_id") val customerId: Int? = null,
) {
    val isCustomer get() = role == "customer"

    /** Decides only what to show. The server checks every request again. */
    fun can(permission: String) = "*" in permissions || permission in permissions
}
@Serializable data class LoginResult(val token: String, val user: User)
@Serializable data class Rows<T>(val rows: List<T>, val total: Int = 0)
@Serializable data class Message(val message: String)
@Serializable data class Created(val reference: String)

@Serializable data class Picture(val url: String, val alt: String = "")
@Serializable data class Fact(val name: String, val value: String, val unit: String? = null)
@Serializable data class RangeItem(val id: String, val name: String, val summary: String, val image: Picture? = null, val caption: String? = null, val facts: List<Fact> = emptyList())
@Serializable data class ProductRange(val slug: String, val title: String, val summary: String, val interest: String, val image: Picture? = null, val items: List<RangeItem> = emptyList())
@Serializable data class ProductFile(val id: Int, val name: String, val mime: String, val role: String? = null, val alt: String? = null, val url: String)
@Serializable data class Product(
    val id: Int, val slug: String, val name: String, val category: String, val summary: String? = null, val description: String? = null,
    val availability: String? = null, @SerialName("lead_time") val leadTime: String? = null, val warranty: String? = null,
    @SerialName("country_of_origin") val origin: String? = null, val price: Double? = null, val currency: String? = null,
    val specifications: List<Fact> = emptyList(), val files: List<ProductFile> = emptyList(),
)
@Serializable data class Block(val type: String, val text: String = "", val header: Boolean = false, val rows: List<List<String>> = emptyList())
@Serializable data class Source(val title: String, val url: String? = null)
@Serializable data class Guide(
    val slug: String, val title: String, val summary: String, val label: String = "", val image: Picture? = null, val path: String = "",
    val blocks: List<Block> = emptyList(), val sources: List<Source> = emptyList(),
)

@Serializable data class Summary(
    val enquiries: Int, @SerialName("quotations_waiting") val quotationsWaiting: Int,
    @SerialName("open_orders") val openOrders: Int, @SerialName("open_tickets") val openTickets: Int,
)
@Serializable data class Enquiry(val id: Int, val reference: String, val subject: String? = null, val interest: String? = null, val message: String, val status: String, @SerialName("created_at") val createdAt: String)
@Serializable data class Line(val description: String, val quantity: Double, val unit: String? = null, @SerialName("unit_price") val unitPrice: Double)
@Serializable data class Quotation(
    val id: Int, val reference: String, val revision: Int = 1, val currency: String, val status: String, val total: Double, val subtotal: Double = 0.0,
    @SerialName("discount_pct") val discount: Double = 0.0, @SerialName("tax_label") val taxLabel: String? = null, @SerialName("tax_pct") val tax: Double = 0.0,
    @SerialName("valid_until") val validUntil: String? = null, val terms: String? = null, val items: List<Line> = emptyList(),
)
@Serializable data class Shipment(val status: String, val carrier: String? = null, @SerialName("tracking_reference") val tracking: String? = null, @SerialName("dispatched_on") val dispatchedOn: String? = null, @SerialName("delivered_on") val deliveredOn: String? = null)
@Serializable data class Order(
    val id: Int, val reference: String, val currency: String, val total: Double, val status: String,
    @SerialName("expected_on") val expectedOn: String? = null, @SerialName("created_at") val createdAt: String, @SerialName("delivery_address") val address: String? = null,
    val items: List<Line> = emptyList(), val shipments: List<Shipment> = emptyList(),
)
@Serializable data class TicketMessage(val id: Int, val body: String, val mine: Boolean = false, @SerialName("created_at") val createdAt: String)
@Serializable data class Attachment(val id: Int, val name: String, val size: Long = 0)
@Serializable data class Ticket(
    val id: Int, val reference: String, val subject: String, val description: String = "", val category: String = "other", val status: String,
    val resolution: String? = null, @SerialName("created_at") val createdAt: String, @SerialName("updated_at") val updatedAt: String,
    val messages: List<TicketMessage> = emptyList(), val files: List<Attachment> = emptyList(),
)
@Serializable data class Document(val id: Int, val name: String, val mime: String, val size: Long, val category: String, @SerialName("created_at") val createdAt: String)
@Serializable data class Profile(
    val name: String, val email: String? = null, val phone: String? = null, val country: String? = null, val region: String? = null,
    @SerialName("marketing_consent") val marketingConsent: Boolean = false,
)
@Serializable data class Device(val id: Int, val kind: String, @SerialName("user_agent") val agent: String? = null, @SerialName("last_seen_at") val lastSeen: String, val current: Boolean = false)
@Serializable data class Notice(val id: Int, val title: String, val body: String? = null, val link: String? = null, @SerialName("read_at") val readAt: String? = null, @SerialName("created_at") val createdAt: String)
@Serializable data class Notices(val unread: Int, val rows: List<Notice>)

/* Staff */
@Serializable data class Card(val label: String, val link: String, val value: Int)
@Serializable data class WorkItem(val id: Int, val title: String, @SerialName("due_on") val dueOn: String? = null, val priority: String = "normal")
@Serializable data class FollowUp(val id: Int, val title: String, val reference: String, @SerialName("next_follow_up_on") val on: String)
@Serializable data class Approval(val label: String, val title: String, val link: String)
@Serializable data class Dashboard(val cards: List<Card> = emptyList(), val work: List<WorkItem> = emptyList(), val approvals: List<Approval> = emptyList(), @SerialName("follow_ups") val followUps: List<FollowUp> = emptyList())
@Serializable data class FieldInfo(val name: String, val type: String, val ref: String? = null, val options: List<String>? = null, val required: Boolean = false, val readonly: Boolean = false)
@Serializable data class ResourceInfo(
    val label: String, val one: String, val group: String? = null, val title: String, val list: List<String> = emptyList(), val searchable: Boolean = false,
    val fields: List<FieldInfo> = emptyList(), val notes: Boolean = false, val create: Boolean = false, val edit: Boolean = false,
)
@Serializable data class Meta(val resources: Map<String, ResourceInfo>)
@Serializable data class ActionField(val name: String, val label: String, val type: String = "text", val required: Boolean = false, val options: List<String>? = null)
@Serializable data class RecordAction(val name: String, val label: String, val fields: List<ActionField> = emptyList(), val confirm: String? = null)
@Serializable data class SearchHit(val type: String, val title: String? = null, val detail: String? = null, val link: String)

/** An enquiry as written on the phone. [clientId] makes sending it twice harmless. */
@Serializable data class EnquiryDraft(
    @SerialName("client_id") val clientId: String, val name: String, val email: String, val phone: String = "", @SerialName("organisation_type") val organisation: String = "",
    val country: String = "", val subject: String = "", val interest: String = "", val message: String,
)

typealias Row = JsonObject
fun Row.text(key: String): String? = get(key).asText()
fun JsonElement?.asText(): String? = when (this) { null, JsonNull -> null; is kotlinx.serialization.json.JsonPrimitive -> content; is kotlinx.serialization.json.JsonArray -> joinToString(", ") { it.asText().orEmpty() }; else -> null }
