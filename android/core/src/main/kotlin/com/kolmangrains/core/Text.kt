package com.kolmangrains.core

import java.math.BigDecimal
import java.math.RoundingMode
import java.text.NumberFormat
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale

private val DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK)
private val TIME = DateTimeFormatter.ofPattern("d MMM yyyy, HH:mm", Locale.UK)

fun money(amount: Double, currency: String): String = "$currency ${NumberFormat.getNumberInstance(Locale.UK).apply { minimumFractionDigits = 2; maximumFractionDigits = 2; roundingMode = RoundingMode.HALF_UP }.format(BigDecimal.valueOf(amount))}"
fun number(n: Double): String = NumberFormat.getNumberInstance(Locale.UK).apply { maximumFractionDigits = 3 }.format(n)
/** Accepts a plain date, or a moment, which is shown as the day it was where the reader is. */
fun day(s: String?, zone: ZoneId = ZoneId.systemDefault()): String = s?.let { runCatching { (if (it.length == 10) LocalDate.parse(it) else OffsetDateTime.parse(it).atZoneSameInstant(zone).toLocalDate()).format(DAY) }.getOrDefault(it) }.orEmpty()
fun time(s: String?, zone: ZoneId = ZoneId.systemDefault()): String = s?.let { runCatching { OffsetDateTime.parse(it).atZoneSameInstant(zone).format(TIME) }.getOrDefault(it) }.orEmpty()
fun size(bytes: Long): String = if (bytes < 1024 * 1024) "${maxOf(1, bytes / 1024)} KB" else "${number(Math.round(bytes / 104857.6) / 10.0)} MB"
/** pending_approval becomes "Pending approval". */
fun words(s: String): String = s.replace('_', ' ').replaceFirstChar { it.uppercase() }
fun label(field: String): String = words(field.removeSuffix("_id").removeSuffix("_on")).replace("Next follow up", "Next follow-up")

object Check {
    private val EMAIL = Regex("""^[^\s@]+@[^\s@]+\.[^\s@]{2,}$""")
    fun enquiry(d: EnquiryDraft): Map<String, String> = buildMap {
        if (d.name.isBlank()) put("name", "Enter your name.")
        if (!EMAIL.matches(d.email)) put("email", "Enter an email address in the format name@example.com.")
        if (d.message.isBlank()) put("message", "Tell us what you need.") else if (d.message.length > 4000) put("message", "Use at most 4,000 characters.")
        if (d.phone.length > 30) put("phone", "Use at most 30 characters.")
    }
}
val SUBJECTS = listOf("General enquiry", "Request a quote", "Request a demo", "Request a data sheet", "Technical advice", "Partnership")
val INTERESTS = listOf("Grain storage", "Grain monitoring", "Grain analysers", "Grain drying", "Complete system", "Partnership or programme", "Not sure yet")
val ORGANISATIONS = listOf("Smallholder farmer", "Commercial farm", "Farmers’ cooperative", "Grain trader or aggregator", "Miller or processor", "NGO or development organisation", "Government agency", "Research institution", "Other")
val TICKET_CATEGORIES = listOf("product_question", "fault", "delivery", "installation", "training", "billing", "other")
