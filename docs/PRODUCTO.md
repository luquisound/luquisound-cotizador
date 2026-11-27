# Luquisound Quotation App

## Objective

Provide a mobile-first, editable graphic quotation for the Luquisound workshop.
The quotation template is the primary interface: tap its title or a row to edit
it using touch-friendly controls. Lucas's target device is an iPhone; Android is
also part of hands-on acceptance.
The app edits one current quotation with browser-local recovery. A private shared
board is implemented for explicitly saving and reopening templates or partial
quotations across the two intended users' devices. The selected host uses
Cloudflare Workers Free and D1 Free, with a shared user-chosen password whose
browser-derived credential is checked on the server and a remembered browser
session for 30 days. Google and Cloudflare
Zero Trust are not dependencies. The canonical custom-domain Worker is operational
with verified password/session protection and the shared board enabled. The
earlier generated-password transition revoked the PIN and sessions without
changing saved quotations. Chosen-password deployment acceptance is recorded
separately in the host runbook. Physical-device acceptance remains separate.
Existing Figma budgets are not imported automatically.

## V1 scope

- Editable title, optional subtitle, and manual quotation rows. Existing notes
  remain in recovered quotations and images; the details form edits only title
  and subtitle. Exchange-rate information stays beside the totals.
- Equipment groups and optional direct installation concepts, preserving multiple
  existing rows per category and arbitrary work.
- Private common catalogue loaded automatically on each device when configured,
  plus previously stored personal entries; every selected description and price
  remains editable. A field may be left blank without requiring a catalogue
  selection.
- Explicit quantity, unit price, ARS or USD currency per row, pending price, and
  included-without-charge state.
- Reviewed bulk addition from one code or name per line, with explicit resolution
  of ambiguous matches, repeated products, quantities and sections.
- ARS and USD totals using a rate saved with the quotation. Automatic-mode
  quotations refresh DolarAPI blue sale hourly; compatible frozen recovery data
  retains its saved rate until an explicit update.
- Optional manual percentage sale discount on the full total or explicitly selected equipment,
  shown separately in the preview and customer image.
- Recovery of the current quotation and a separate persistent catalogue cache,
  preserving existing local products and approved prices.
- Opt-in private shared-board saving/opening with an internal name, explicit
  replacement or save-as-new, and conflict detection. One searchable grid lists
  newest updates first, without category controls or headings.
- Confirmed shared-entry deletion, a visible 30-day trash and explicit restoration
  with revision checks across devices, preserving the open working quotation.
- Confirmed manual emptying of the trash, guarded by the reviewed board version
  and preserving active entries and the open working quotation.
- PNG image with only the graphic quotation, plus browser file sharing or download.

Without the configured common catalogue service, a new browser starts empty.
No supplier information, historical quotations,
customer details, costs, or commercial prices are published in source or bundle.
Tests use synthetic data only. Internal cost and suggested catalogue price are
not substituted for the actual sale price of a quotation.

## Graphic contract

The initial view starts directly with the yellow quotation header, without
leading workspace space or a global historical-source banner. Private source
metadata and stock rules remain in their existing internal workflows.
Keep field validation contextual and omit global pending-data notices. Show the
pending-price count beside the totals in the preview and image.
Custom quotations use a yellow #FFDA00 header with the original multicolour
full horizontal logo, dark title and optional subtitle, and a dark
separator. Labels, empty-title hints, and keyboard focus also remain dark for
contrast. The responsive preview and PNG renderer share their palette and logo
resource through `graphic.ts`. Preserve the white body with two sections,
right-aligned amounts, totals, and dark contact footer. The approved public contact
footer is 11 7358-1958 and @luquisound.ok. Fixed quotations remain in Figma with
their existing dark headers; this app change does not modify those assets.

The editable header stacks the brand and title on narrow screens. Typography
scales with its container without a size jump at the tablet breakpoint. From
1024 CSS pixels, the brand sits on the left and the editable title and subtitle
on the right; long text wraps and determines the header height. Keep the logo's
original proportions, safe-area padding and the title's 48-pixel touch target.
These responsive screen rules do not change the fixed-width Canvas PNG layout.

Visible currency labels use `$` for Argentine pesos and lowercase `usd` for
US dollars throughout the editor, catalogue, quotation preview and PNG, including
the exchange-rate legend (`1 usd = X $`). Stored currency identifiers, backups,
source metadata and calculation keys remain `ARS` and `USD`. Numeric price inputs
use a separate amount-only formatter, independent of the displayed label length.

The document label beside the logo has a direct menu with exactly three choices:
audio quotation, soundproofing quotation, or general quotation. The optional
`Quotation.documentType` stores `audio`, `soundproofing`, or `general` separately
from the editable project title and subtitle. Older quotations without it keep
the audio label without migration. A non-default label is meaningful recoverable
content even before adding rows. Current recovery, shared-board snapshots,
thumbnails and PNG output preserve the selected label; the menu itself is absent
from customer images. New quotations retain the audio default.
Below 640 CSS pixels, the logo and document menu share one row above the project
title. The menu keeps its 48-pixel touch target and a visible text underline on
focus, without a surrounding frame. Tablet and desktop header layout is unchanged.

Except for the primary harness control described below, each row has separate
edit buttons: its description opens the full row editor;
its amount opens "Editar precio" with one unit-price or service-price field, an
ARS/USD selector, and Save/Cancel actions. An explicit currency change converts the
draft amount using the quotation's saved rate and the conversion rules below,
including the persisted reference that prevents repeated-switch rounding drift.
Blank stays blank and native zero needs no rate; nonzero amounts require a valid
rate. A failed conversion keeps the draft amount and currency intact with an error;
the user can still save those retained values. Save applies price and currency;
the harness activation/deactivation action also applies selection. Cancel or
Escape discards all modal changes.
The template amount remains quantity times unit price.
Other row fields and provenance stay unchanged; fixed services use quantity one
and the service amount described below. Manual price inputs accept up to 15
characters, including separators. The Argentine money grammar, two-decimal and
safe-cent checks still apply. Overlong edits fail without truncating historical
or imported values. Blank means pending;
zero is priced, except an already included row stays included at zero. A positive
price makes an included row charged. Invalid nonblank input blocks saving in
this dedicated editor; Cancel discards its draft.

The full modal for equipment and other custom rows starts with "Producto", a
unit-price field with a compact currency selector beside the amount, and
"Agregar" or "Guardar". The product field combines SKU, brand and name search with independent
manual entry, without an initial
catalogue accordion. Only an explicit result choice selects a catalogue product;
typing, blur or saving never applies a match automatically. Selection preserves
the row's identity, section and quotation category while copying the
selected product's approved price, currency and private provenance together.
Quantity is preserved for variable-quantity rows; cables and labour use one.

For a product with a nonblank SKU, individual and bulk selection copy only the
approved commercial title into the row and start with an empty detail. Model,
variant, size and unit/pair/set presentation that identify the sale must remain
in the approved title. Copy the complete approved title unchanged, including any
SKU or other code already in it. Do not append a missing code, move a code to the
detail, or infer which part of the title is a model. The source catalogue and
private SKU remain unchanged and searchable. Supplier specifications remain
catalogue/private source information; they are not automatically customer text.
Users may add a detail explicitly afterward. Entries without a SKU retain their
maintained detail.
The row editor's catalogue suggestions and bulk-review candidates use the same
complete title, displaying the separate SKU for identification. Search still uses
the original catalogue data; typing a code alone never selects or changes a row.
Only explicit selection copies the approved title into a quotation. Reading,
recovery, compatible imports, refresh and rendering/export never rewrite
their existing concept or detail.

The full row editor uses a bottom sheet on narrow screens and a centered dialog
on desktop. It uses plain white fields, inline currency labels and adjacent
unit-price and total-price inputs when the valid quantity differs from one,
without nested price panels or decorative badges. A single fixed
footer contains Delete, Cancel and Save in visual and keyboard order; new drafts
show only Cancel and Add. Delete remains outside "Mas opciones", requires
confirmation and removes only the open row. Fields scroll independently from the
heading and footer. Adapter "Guardar y agregar otra medida" remains available
inside "Mas opciones".

Dialogs follow the visible viewport when the software keyboard opens or closes,
including browsers that keep their layout viewport unchanged. The full editor
keeps its heading and actions above the keyboard while its fields scroll.
Viewport changes preserve the current draft and focus; pinch zoom retains normal
document sizing and panning.

Variable-quantity rows in the full editor offer linked unit-price and total-price
inputs in the row currency when the valid quantity differs numerically from one,
including fractions below one. Quantity one, including equivalent decimal forms,
and invalid quantities show only the full-width unit-price input. Returning to one
preserves the current unit price and clears temporary total edits and feedback.
Editing the unit price or quantity recalculates the
total. Editing the total divides it by the positive quantity and rounds the unit
price half up to cents using integer arithmetic. The entered total stays editable
until blur; then the field shows the actual rounded line amount, with a visible
adjustment note when it differs from the requested total. Only quantity and unit
price are stored; preview and PNG keep the same existing line calculation.
Blank total clears the unit price to pending. Invalid total edits require correction
or clearing before saving and never replace the last valid unit price. Both manual
money inputs retain the 15-character limit; generated text is never truncated.
Quantity, size, currency, category, catalogue, included-state and factory-mode changes
discard a temporary total draft and recalculate it from the active row. Total edits
use the same manual-price path, preserving provenance and resetting the currency
conversion reference. Factory and included locks apply to both price inputs;
fixed services keep their single service amount.

"Mas opciones" contains variable quantity, optional detail, quotation category,
included-without-charge state and private provenance.
Its closed summary reflects the active variable quantity, category,
detail presence and included state. Opening or closing it does not reset values.
Currency and conversion errors stay visible in the price section while these
options are closed. The compact selector uses the existing saved-rate conversion
and preserves its validation, included state and factory-equipment behavior.
The full editor retains pending and invalid drafts; editing only a description
does not approve a pending amount or change an included state. Cancel leaves the
quotation unchanged. Pricing, source, availability and image-output rules remain
the same.

PNG width is 1080 pixels. Height grows with content; long descriptions wrap and
blank details do not reserve a line. Controls, pending validation, and editing
hints never appear in the image. The approved brand guide provides Pliant Bold
Expanded (700, real width axis 125%) for titles and totals, and Barlow Regular
(400) for body text. A licensed static Pliant instance at those exact axes and
the original Barlow Regular are self-hosted; this does not
identify the condensed font in older private quotation examples. PNG preparation
requires both actual faces to load and reports an error when they are unavailable.
The source quotation examples remain private and are not copied into the repo.
The displayed/exported title preserves the entered text. No decorative plus sign
is inserted; a plus sign explicitly typed as part of the title is retained.

## Optional audio categories

Equipment keeps optional category metadata. Installation uses optional direct
concepts. The default order within each parent section is:

| Equipment | Installation and accessories |
| --- | --- |
| Amplifier / DSP | Cables and accessories |
| Additional amplifier | Stereo bypass connector |
| Subwoofer | 3D adapter rings |
| Speakers or component sets | Installation labour |

Equipment categories support several independently editable concepts, including
separate front and rear speakers, and do not prefill commercial descriptions.
The four direct installation concepts use these stable IDs and names:

| Stored ID | New concept | Recognized old manual name |
| --- | --- | --- |
| `cables` | Cables y accesorios | Cables y accesorios |
| `harness` | Ficha bypass estereo | Ficha / arnes |
| `adapters` | Aros adaptadores 3D | Aros / adaptadores 3D |
| `labor` | Mano de obra de instalacion | Mano de obra |

An unused installation concept can open a temporary draft with that name and quantity
one. The primary harness control opens "Editar precio" as described below. Cables and
labour start with a pending price in the quotation's default
currency. A new harness draft starts with the approved ARS 70,000 unit price,
including in a quotation whose default currency is USD; its amount remains editable
and stored quantities are preserved. This harness preset applies only when
creating a new draft.
It never overwrites existing or recovered harnesses, imported prices, manual
overrides, currencies, included states or pending prices, and is not applied by
reclassification. Except new adapters,
which first focus size selection, its modal focuses and selects the unit-price
input without product search, catalogue or category
selection. In the full editor for independently classified harness rows,
"Mas opciones" retains quantity, detail and explicit included state; currency
remains beside the price.
Existing-row removal stays in the visible full-editor footer. No detail, supplier
data or included state is supplied automatically.

The primary harness control opens "Editar precio" with editable price and currency,
without an inclusion checkbox or an "Editar datos" link. Its yellow primary action
is "Activar ficha" when initially inactive or absent, or "Desactivar ficha" when
initially active. The white secondary action is "Cancelar"; there is no separate
save action. The modal remains available while inactive. An absent or inactive
harness uses the same full-width "+ Ficha bypass estereo" action and dashed
separator as the other empty concepts, without an amount, detail or status subtitle.
If no row exists, its modal draft starts inactive at ARS 70,000. Saved rows retain
their fields and editable price. Only an active harness displays its actual amount
in the template. Merely displaying or opening it creates no stored row, total or
PNG content. Submitting applies the explicit activation/deactivation, draft price
and currency atomically. Editing price or currency never changes selection.
Cancel or Escape discards all draft changes. Explicit selection remains stored
as `harnessSelection.enabled`. An active harness participates normally; an inactive
harness retains its saved price and fields for later reuse but does not participate
in totals or image output. Existing harnesses without that metadata remain active
with their historical values. Activation/deactivation preserves price, currency
and conversion references unless explicitly edited in the modal. Exclusion remains
independent of the included-without-charge price state.
With no active rows, both displayed totals are zero even before an exchange rate
is available. This does not make an empty quotation eligible for image output.

Cables and labour are fixed services: an `extras` row classified by the exact
`cables` or `labor` ID always uses the canonical quantity string `1` and one
editable service amount. This applies to direct, custom and catalogue rows.
Neither editor shows a quantity control or quantity summary for these services.
Harnesses, adapters and equipment retain their existing quantity behavior.
Names alone do not classify a service; bulk entry remains unclassified until an
explicit category choice.

Preparing a working copy of an older service preserves its rounded native line
amount. For example, a synthetic quantity two at unit price 100 becomes quantity
one at service price 200 in the same currency. `fixedServiceOrigin` version 1
retains the exact original quantity, unit price, price state and currency, plus a
`requiresPriceReview` flag. Preparation is idempotent and preserves row identity
and private catalogue provenance. Pending prices, invalid quantities or prices,
and overflowing charged amounts become a pending service price requiring an
explicit edit; no amount is invented or approved. An included service with valid
quantity remains included at zero, retaining its previous amount in the origin
when it cannot be represented as a valid service price. Review-only drafts remain
meaningful recoverable content and block image delivery.

Persistence readers and compatible backups preserve raw historical rows and
validated origin metadata without converting them. The current editable copy is
prepared after current-quotation recovery; archived bytes and source backups
remain intact. New or edited service rows must have
quantity exactly `1` when applied. Existing duplicate rows remain independent.

New adapter rows require an explicit choice between two user-approved variants:

| Adapter size | Editable initial unit price |
| --- | --- |
| 6.5 inches | ARS 25,000 |
| 8 inches | ARS 35,000 |

New adapter rows show size and quantity in the main form. Quantity remains
independent; there is no forced pair or total-price preset. Explicit size selection copies
the corresponding unit amount, ARS currency, concept and variant identity
together while preserving quantity. The user can edit that amount. Reopening a
row never reapplies a preset or replaces a saved amount/currency. The selected variant is retained in
the approved concept wording. Legacy generic adapter rows may keep an unspecified
size and their original name; never infer a variant from price or quantity.
Existing rows show their measure and offer "Guardar y agregar otra medida";
this saves current edits and opens a new temporary row without replacing the
existing one. Correcting the current variant's size is a separate field in
"Mas opciones". The new direct form has one size selector, with no variant-reuse
selector. The new harness uses its separate approved preset; cables and labour
start without a commercial price.

The direct price input remains enabled for included rows. Entering zero keeps
included, clearing it means pending and a positive amount becomes priced. Saving
without a price edit preserves the stored amount and state, even if an included
row retains a previous nonzero amount. Toggling included and back without a price
edit restores the previous pending/priced state. Invalid drafts remain editable
and cannot produce a final image.

Direct editing applies only to an `extras` row with one of those category IDs,
no provenance and an exact canonical, adapter-variant or recognized old name.
Recovery and save never rename old concepts. Custom wording, unclassified manual rows and any
catalogue provenance retain the full editor; source prices, original amounts
and availability policies are preserved. No classification is inferred from text.

Equipment and adapters retain their named add action below current entries.
Cables and labour accept one concept for new entries or reclassification; an
occupied category directs the user to edit it. Existing repeated concepts in
those categories remain editable and are never merged or removed automatically.
The harness suggestion disappears when occupied, but another harness can still
be classified manually. The preview shows only the two parent section headings;
each item uses its own product name. "Otro concepto" remains
a secondary repeatable action for manual or catalogue entry. Add controls fill
their own row width with a minimum 48-pixel height without covering neighbouring
rows or price controls. Unused suggestions create no quotation rows, prices,
totals, image content or recoverable content; legacy blank rows remain inert.

Opening a category or adding another concept starts a temporary draft. Applying
it adds the row; cancelling, closing, or pressing Escape discards it without
changing the quotation or invalidating a prepared image. Applying an entirely
empty new draft adds nothing. Saving a new row rechecks the 1000-row limit.
Custom rows can still be classified or reclassified within their section, or
changed to a free-form concept. Removing the final item restores its empty
suggestion. Applied changes invalidate a prepared image.

Optional `audioCategory` metadata is saved with a row and restored on reload,
alongside its identity, amounts, currency, and price state. Rows without that
metadata remain compatible; categories are never inferred from their wording
or a catalogue selection. Unknown values or categories incompatible with the
row's section are discarded without losing the row or its other fields.
Category metadata alone is not meaningful quotation content.

### Factory equipment

Equipment classified as `speakers` (including component sets) or `subwoofer` can
explicitly enable the factory-equipment checkbox. The active description is
"Parlantes de fabrica" or "Subwoofer de fabrica", with empty detail and an
ordinary priced zero. Quantity remains unchanged; this is distinct from the
included-without-charge state. Product, detail, price and included editing are
disabled while the mode is active. Currency remains editable between ARS and USD;
the active zero stays zero without requiring a rate or changing the original
snapshot. Turning it off, or changing to another category, restores the exact
previous fields and conversion anchor before applying that change.
Pending, invalid and included originals remain distinguishable.

Private `factoryEquipment` version-1 metadata stores the eligible category and
the original concept, detail, unit price, price state and currency. The row keeps
any prior conversion anchor unchanged while factory mode is active. It preserves
the raw text, quantity, row identity and existing catalogue provenance. Recovery,
compatible backups validate and retain that metadata; no factory mode is
inferred from a legacy name or zero price. The active state is validated against
its canonical description, zero amount, priced state and valid ARS or USD currency;
the active currency need not equal the stored original currency. Supplier
availability does not apply while the row represents equipment already in the vehicle; restoring
the original sale row restores the normal source checks. The catalogue itself is
unchanged. Preview and PNG show only the active factory description and zero,
without the retained original product, detail, source or mode metadata.

### Adapter variants

Adapter rows can optionally declare an explicit product identity, a positive
diameter in inches with up to three decimal places, and a sale presentation
(unit, pair or set). The quantity and unit price refer to that presentation;
the app never converts a pair or set into individual physical units. Size accepts
comma or dot decimal input and is stored canonically with a comma. A completed
variant may use the generic "Aros adaptadores 3D" concept when no description was
entered. Merely opening or cancelling its editor still creates nothing.

Selecting an existing adapter variant for a new addition copies its identity
and editable commercial snapshot, while the entered quantity is the amount to
add. Explicit direct size selection supplies the stable approved preset identity
and a unit presentation, preserving the editable amount rules above. Variant
reuse remains available in the full editor; the direct form identifies its
approved variant through the size selector. A catalogue selection copies the
product ID as a quotation-local reference;
the size and presentation must still be declared explicitly. Future catalogue
updates never change these quotation values. Manual variants receive their own
identity; matching words alone do not identify the same product.

Only a new adapter addition can accumulate into a unique existing variant with
the same identity, size, presentation, concept, detail, currency, price state,
unit price and provenance snapshot. Pending or invalid amounts do not accumulate. Quantities are
added using exact integer thousandths, retaining the existing row ID. The
native rounded amount must equal the sum of the two original line amounts;
otherwise both rows remain separate. Overflow rejects the change.
Rows with a currency-conversion reference never accumulate automatically: each
must retain its own source amount and original line rounding when switching back.
The 1000-row limit applies to the resulting rows, allowing an exact accumulation at the
limit. Editing, recovering or reloading rows never triggers accumulation.

Declared variants display as individual rows with their product name, size,
quantity, sale presentation, meaningful details and native rounded line amount.
Every source row remains independently movable, editable and removable, including
variants separated by another accessory. Pending, explicit zero and included
states remain distinct. The PNG uses the same individual rows without editing
controls. Text wraps and increases the image height rather than clipping.

Optional variant metadata is validated and recovered alongside its row. Missing,
invalid or incompatible metadata is omitted without losing the original row.
Legacy adapter descriptions are never parsed to guess their size or identity;
they remain independent until explicitly classified in the editor. No group
record or new storage key is introduced, and catalogue storage remains separate.

Without a saved order, the preview and PNG use the table's category order within
each section, keeping the existing relative order of items in each category.
Free-form and legacy unclassified concepts initially follow categorized items.
Users can move each item to any position within its original parent section,
including between items of other audio categories. This also applies to manual
concepts, generic legacy adapters and declared adapter variants. Moving changes
layout only, never the row's section or category. Categories do not force items
to stay together, and subcategory headings are not repeated in the preview.
Empty suggestions and add actions are not draggable quotation content.

Dragging starts directly on an item after a small mouse movement, or a 250 ms
touch hold followed by movement. There are no separate grips, control strips or
reserved gutters. Short description and price taps retain their editing actions;
an early vertical swipe scrolls the page normally. Each parent section has one
sortable list of individual rows, and dragging cannot cross between the parents.
Dragging shows the destination and scrolls near viewport edges. A successful
drop applies one change. Escape, pointer cancellation, loss of window focus or
page visibility discards the drag.

Holding and releasing without moving leaves the order unchanged. There are no
Up/Down buttons or quotation ordering menus on right-click, Shift+F10 or the
context-menu key. Keyboard dragging, visible focus and Spanish screen-reader
instructions and announcements remain available.

Optional `Quotation.rowOrder` stores up to 1000 row IDs without changing the source
`rows` array. A saved row order takes precedence over compatible legacy
`Quotation.blockOrder` metadata. Recovery validates and deduplicates bounded
metadata without migrating older quotations or modifying the catalogue, legacy
workspace or quotation-library stores. Unknown references are ignored, deleted
references are pruned on reorder, and new rows append within their parent section
in source order. Moves preserve row identities, prices, currencies, discount
selections, provenance and harness selection. An inactive harness is not draggable;
its remembered row position can be reused on activation.

Below the template and contact footer, a combined control has two adjacent actions:
"Restaurar orden predeterminado" and an undo arrow labelled
"Deshacer restauracion del orden". Restore removes visual row and legacy block
overrides for both sections, returning to canonical category order and stable
source order within each category. It is disabled when the visible order already
matches that default. Earlier versions reordered source rows directly, so their
prior insertion order cannot be reconstructed; their stored relative order is the
compatible base. The arrow is enabled only after a successful restoration and
recovers its exact preceding layout, retaining later price, text and rate edits.
Undo is in-memory for the current quotation and expires after use, another move,
row addition/removal, reclassification, a row visibility change or reload.

Preview, validation issue numbers and PNG use the same order of nonempty
concepts. A committed move, restore or undo invalidates a prepared image when
the order changes; a cancelled or unchanged drag does not. PNG output
contains individual entered concepts and adapter variants under the existing two
section headings; unused category labels, empty suggestions and controls are
omitted. Physical Android and iPhone acceptance remains distinct from browser
touch emulation.

Quotation categories are independent of imported catalogue categories. Product
selection preserves the chosen quotation category and follows the existing
approved-price and currency rules. No category approves a price, infers an
included-without-charge item, or converts a row's currency. Pending prices,
explicit zero, and included states retain their distinct meanings.

## Calculation contract

- Money input follows Argentine separators: 1234,56 or 1.234,56. A dot groups
  thousands; a comma marks decimals. At most two monetary decimal places.
- Quantities must be positive, without thousands separators, with at most three
  decimals. Comma or dot is accepted as the quantity decimal separator.
  Cables and labour in the editable quotation always use quantity one and an
  editable service price; other categories keep variable quantities.
- Represent prices and totals as safe integer cents. Compute quantity times
  unit price using integer arithmetic, round each line half up to the nearest
  cent in its own currency, then sum complete lines separately into ARS and USD
  subtotals. Use exact BigInt/integer-rational arithmetic and reject overflow
  before returning safe integer cents.
- Each row has an explicit ARS or USD currency. An explicit currency edit converts
  the entered unit amount using the open quotation's saved `exchangeRate`:
  `USD = ARS / rate` and `ARS = USD * rate`. Use exact BigInt/rational arithmetic,
  round half up to cents, and preserve quantity, price state and source provenance.
  Blank stays blank and explicit zero stays zero without requiring a rate. A zero
  rounded from a positive conversion retains its base and needs a valid matching
  rate to restore that positive amount; it is not a new explicit zero. For a
  nonzero amount, an absent, invalid or overflowing rate blocks the change with
  an error and leaves both amount and currency unchanged. This action does not
  fetch or invent a rate, approve a pending price or convert historical rows on
  recovery. New manual rows default to ARS. The retained
  `quotation.currency` field is only a legacy default: recovered rows without
  currency inherit it, and new rows in those quotations use that default.
  New and edited rows store their currency explicitly.
- Validated private `currencyConversionOrigin` metadata retains a conversion base
  on a quotation row. Switching back with the same numerical rate and an
  untouched amount uses that base to prevent accumulated cent rounding. Recovery,
  compatible backups preserve the anchor with the row. Manual
  price edits, adapter-size choices and explicit catalogue selection reset it;
  quantity changes do not convert the unit amount. A factory row may change its
  active zero currency without using or replacing its retained paid-price anchor.
  Disabling factory mode restores the original product's price and currency,
  consistent again with that prior row anchor.
- Converted price text must fit the 15-character input limit. Prefer grouped
  Argentine notation; if grouping does not fit, use an ungrouped amount with the
  same comma decimal separator. If neither representation fits, reject the
  conversion without truncation, partial changes or a different amount.
- Supplier list prices, costs and historical reference amounts retain their
  source currency. Selecting a catalogue product copies its approved price and
  currency together; quotation edits do not convert or update catalogue prices.
- The rate states how many ARS equal one USD, using Argentine separators, a
  positive value, and up to six decimal places. An automatic-mode quotation requests DolarAPI
  blue sale through the server automatically when its saved fetch reference is
  one hour old or absent. Save the value and source timestamp together. This
  includes recovering the current quotation after reload. Poll while visible and
  online and check again on return or reconnection, independently of persistence
  errors or saving pauses. Compatible current recovery data carrying a frozen
  rate stays frozen after reload. "Actualizar dolar guardado" requires
  confirmation and resumes automatic lookup for the current copy without
  modifying its row prices. Recovered
  manual rates remain valid without invented provenance until
  a successful automatic lookup replaces them. See `EXCHANGE-RATE.md`.
- Apply a valid manual quotation discount in each native currency before
  conversion: `netARS = arsSubtotal - discountARS` and
  `netUSD = usdSubtotal - discountUSD`. Without a discount, each net subtotal
  equals its native subtotal. Convert each net currency subtotal once, rounding
  half up to cents: `totalARS = netARS + halfUp(netUSD * rate)` and
  `totalUSD = netUSD + halfUp(netARS / rate)`. This total calculation never
  converts individual row amounts or derives one total from the other. Explicit
  row-currency editing is the separate unit-amount operation described above.
  Show both calculated totals when at least one row has a known amount.
  The preview and image include the explicit rate. An absent, invalid, zero, or overflowing rate
  blocks image preparation; a recovered quotation remains editable without an
  invented rate.
- A blank amount is pending, not zero. An explicit zero is valid. Included without
  charge is a separate state with a zero subtotal, labelled as included.
- Omit completely empty rows. An otherwise valid row with a pending price appears
  as "Pendiente" in the preview and PNG. Sum the known amounts using the existing
  discount and exchange rules. Label both totals "TOTAL PARCIAL" and show a short
  note below them with the number of pending rows excluded. When every price is
  pending, show "TOTAL PENDIENTE" and the count without either numeric total.
  Board entries remain marked "Por completar" while prices are pending.
- A missing concept with other content, invalid quantity or amount, required
  legacy service review, blank title, no nonempty rows or numeric overflow
  blocks image generation. Availability and exchange-rate checks also apply
  to partial quotations.
- Incomplete current quotations can still be recovered. No supplier discount,
  tax, supplier rounding, automatic margin, or inferred commercial rule is implemented.

### Manual quotation sale discount

A quotation may explicitly apply one manual percentage sale discount. It has no
default commercial percentage and is distinct from a supplier discount or margin.
"Sobre el total" stores `{ percentage: string, scope: 'total' }` and covers all
priced lines, including installation and accessories. Its base follows edits and
new lines. Pending prices are excluded until priced; included items cost zero.
"Elegir ítems" retains the existing `{ percentage: string, rowIds: string[] }`
format and discounts only the selected, eligible equipment. Existing saved
discounts continue to use that selection. The percentage must be positive,
at most 100, with up to two decimal places.

No action changes original row prices, currencies, catalogue amounts or
provenance. Applying, editing or removing a discount is explicit; Cancel or
Escape leaves the quotation unchanged. Sum the rounded eligible line amounts
by native currency and apply the percentage once per currency, rounded half up
to cents. Subtract those amounts before the existing currency conversion. The
editor, board and PNG distinguish both scopes; a full discount shows the
subtotal, discount and net total, with partial-total labeling when appropriate.

For item selection only, IDs remain fixed and newly added rows are not selected
automatically; excluded or invalid selections retain the existing review
behavior. Neither mode can override price validation or availability guards.
Current recovery and the shared board validate both formats. "Nuevo presupuesto"
starts without a discount. Catalogue storage and previously stored library bytes
remain independent.

### Received payments and quotation balance

Each quotation can optionally store received deposits and partial payments,
separately from its quoted price and sale discount. Entry requires the actual
date, payment type, positive amount and currency. Select the balance currency
when recording the first payment; it remains fixed while payments exist.
Payments in the other currency use the explicitly agreed ARS-per-USD rate,
stored with the payment, with exact cent rounding. Changes to prices, discounts
or the quotation exchange rate update the balance without revaluing prior
payments. A partial quotation labels the balance as partial, and a complete
overpayment is shown as credit instead of a negative amount due. The data
follows the quotation in current recovery and on explicit board saves, without
billing, collection reminders or external ledger integration. Removing a payment
requires confirmation. PNG includes the payments and balance only after the
user opts in for the working copy; switching the option invalidates prepared
images. Existing quotations without payments remain compatible.

## Current recovery, shared board and privacy

The editor has one current quotation. Its recovery snapshot uses localStorage
key `luquisound.current-quotation.v1`, atomically including validated board source
context and the exact pending save command when present. The persistent catalogue
and approved prices use `luquisound.catalog.v1`. These stores are independent and
belong to the current browser and origin. Previously stored
`luquisound.quotation-library.v1` bytes are left untouched by the current app.
A read-only server endpoint supplies the private
common catalogue on startup and after the daily 08:00-09:00 Buenos Aires source
window, with a 09:00 daily app cycle while visible and online. There is no refresh
button or hourly catalogue polling. An independently enabled, session-protected
Cloudflare API stores explicit shared-board quotation snapshots in D1. The new
host reads the existing private Blob catalogue and preserves its validation and
availability rules; supplier observation/publication remains on the independent
Apps Script/Vercel pipeline.
The app does not add analytics or synchronize locally approved catalogue prices.

The header contains the brand and editable quotation details. Below the template
and contact footer, always-visible buttons open "Guardar en tablero", "Tablero",
"Pegar codigos o nombres" and "Nuevo presupuesto", including when the quotation
is empty. The combined restore/undo order control remains available there.
Shared save/open actions preserve the current editor and its contextual guards.
The personal catalogue manager is not mounted. Its add, edit, delete, source
import and backup import/export controls, including the alternative
"Revisar catalogo" storage-error action, are unavailable. Existing local products,
prices and cache remain available for selection without deletion or migration.
"Nuevo presupuesto" replaces only the
current quotation, offering save/continue/cancel before unsaved work or an
unreadable recovery record is replaced. It preserves the catalogue, approved
prices and legacy workspace key. The shared board supports named complete or
partial snapshots, opening, replacement and save-as-new. Categories are no longer
shown or edited; replacements preserve existing category metadata and new entries
have no category. Previously pending commands retain their exact category fields
for explicit retry, without migration or automatic submission.
Each card offers confirmed deletion through its options menu. The visible trash
retains full snapshots for 30 days and restores their identity, category and data.
"Vaciar papelera" explicitly confirms the number of entries and that they cannot
be restored from the trash afterwards. Cancel or Escape changes nothing. The
command binds the reviewed board epoch/revision; any intervening board change
requires refreshing and a new confirmation. Emptying preserves active entries,
the working copy, categories, bounded operator history and deleted-ID markers.
An uncertain response retains the exact command for explicit retry while its
dialog is open; reloading never submits it automatically.
Delete and restore require the selected entry revision and board epoch; concurrent
changes require a refresh and another explicit choice. The open quotation remains
independent. Deleting its own board source detaches the working copy for a new save.
An unresolved save must be confirmed before deleting or restoring entries.
Names may repeat and never select the replacement target. Saving as new retains
the original and links subsequent saves to the new entry. There is no automatic
shared archive of every edit or quotation-history import/export UI. Downloading
or sharing a PNG leaves the quotation open.

Reloading recovers the working quotation, board identity/revision/epoch and any
exact unresolved save command together, without automatically issuing a POST.
An explicit retry retains the operation ID and submitted quotation; the server
confirms a previously committed result or reports a conflict before another
version can be submitted. Errors and cancellation preserve the working copy.
Confirmed shared saves and opened snapshots keep their saved dollar frozen;
the existing explicit dollar-update action can resume automatic lookup. Board
saving does not require PNG readiness or approve current supplier availability.
See [QUOTATION-BOARD.md](QUOTATION-BOARD.md) for the implemented protocol and
server password/session activation gates.

Automatic loading combines the common catalogue with the latest local state by
supplier and SKU. It updates common metadata and historical references while
preserving approved prices, currencies, identities, personal entries, and the
current quotation's row values. A private source can explicitly replace a named
document scope: imported entries absent from that replacement are retired, and
retained entries receive its authoritative metadata and references. Manual
entries without source provenance and entries outside that scope are preserved.
Source replacement never edits the current quotation. Invalid keys, conflicts,
limits, and network failures leave local data unchanged until the next daily cycle. A paused or
unreadable catalogue store is never overwritten by the common catalogue.
See `SHARED-CATALOG.md` for activation.

Without board context or a pending save, an untouched blank proposal remains in
memory. Default headings, currency, and
placeholder rows and an automatically attached rate do not create recoverable
content. Partial concepts with pending prices are meaningful, and recovery keeps
the current quotation and row identities. Replacing the current quotation does
not automatically archive it; previously stored library bytes remain intact.

When `luquisound.catalog.v1` is absent, the app may seed its catalogue from a
validated legacy `luquisound.workspace.v1`. It does not reopen old quotations.
The legacy key is never rewritten or deleted.
Invalid legacy data is not used as a catalogue source.

Current recovery and catalogue caches are individual browser storage; they are
not the shared board. Browser clearing, private mode, device loss, or origin
changes can remove access to those local records. Moving to the new host does
not automatically migrate recovery, pending commands or catalogue caches from
the old origin; preserve its data. The app does not encrypt local data. Shared
snapshots require the private API and verified server-signed session protection,
including HTML, assets, API paths and alternate/preview URLs.
Backups can contain private business data
and must be stored privately; no backup belongs in the public repository.

Compatible catalogue backup helpers preserve approved prices, currencies, item
IDs, metadata, and provenance without loss. They use the existing Workspace v1
envelope with
`quotations: []` and `activeQuotationId: null`. These formats remain supported by
the parsers and serializers; the app offers no catalogue import/export workflow.
A compatible old full-workspace backup contributes only its
catalogue; no quotation is restored and the current quotation is unchanged. This
lossless backup path is distinct from the `luquisound.catalog` private source format,
which merges source records without importing manually approved sale amounts.

JSON validation checks schema, version, identities, dates, field lengths, and a
5 MiB limit; unknown properties are discarded. Corrupt stored data is not
overwritten automatically. An unreadable current recovery record remains intact.
The app offers no catalogue reset or resume control. A paused or unreadable
catalogue remains protected; reloading reads the current stored state again.
Save failures remain visible and isolated to their store.
Changes from another tab pause saving for
the affected store to avoid silently overwriting its work. Current recovery and
catalogue writes also compare their expected stored bytes again immediately
before writing, covering conflicts detected before a delayed storage event;
this is optimistic protection rather than a transactional cross-tab database.
Hourly automatic-mode exchange-rate updates remain active. Limits are 1000 rows
in the current quotation and 2000
catalogue entries. The legacy parser still validates up to 500 quotations in an
old backup before extracting a catalogue. Quotations from that file are not
restored in the current app. The private board allows 100 entries and 100
categories and 5 MiB of active board data. The Cloudflare D1 adapter limits each
serialized quotation entry to 256 KiB and its save-request envelope to 260 KiB.
The most recent 50 prior entry snapshots are retained globally, not 50
full-board versions. Capacity failures preserve the working quotation; there is
no active-entry eviction. See [CLOUDFLARE.md](CLOUDFLARE.md) for Free-plan limits
and operator export/recovery boundaries.
Canvas export is limited to 16 million pixels with an explicit error
rather than truncation when exceeded.

Selecting a catalogue entry copies its valid manual price first, otherwise its
explicit reviewed list price, and the corresponding currency together, including
an explicit zero. Without either price, one
unambiguous explicit currency across its source references supplies the row
default without copying any amount; missing or conflicting reference currencies
fall back to the catalogue entry's currency. Later catalogue updates or removals
do not change the current quotation's row prices or currencies. A catalogue
refresh can still invalidate a protected product's availability and block image
delivery until that row is reviewed.

## Shared-board and legacy-library boundaries

The former browser-local named quotation library is not mounted in the current
app. Its save, open, duplicate, delete, backup and import workflows are not
available. Existing `luquisound.quotation-library.v1` bytes are not read,
rewritten or deleted by normal app use; removing the UI does not migrate or erase
previously stored quotations. Current-quotation recovery, compatible frozen-rate
metadata and catalogue storage remain independent. The new private shared board
does not read, upload or migrate that old library. It uses its own server API and
dedicated private store; saved board entries remain separate from local recovery.

A quotation connection to Sheets or Drive is future work and is not implemented.
No quotation is uploaded or synchronized through those services. The existing
supplier-observation use of Drive does not provide quotation history.

The repository remains public even when deployment access is restricted. Never
commit supplier lists, discounts, internal costs, customers, real quotations, or
secrets. Deployment protection and access for intended users must be checked
separately. The selected login checks the shared password on the server, never through
a frontend comparison. Only the login form/submission is public; app assets and
APIs require a valid signed session. The cookie is HttpOnly/Secure/SameSite=Strict,
has Path=/ and lasts 30 days. Five login attempts per 15 minutes per HMAC-derived
IP bucket, with 128 bounded buckets and a global 50-attempt limit per 15 minutes,
are enforced in D1 before password verification. D1 failure blocks login, while valid
session checks need no D1 query. Full signer/password rotation revokes all sessions;
logout clears the current browser cookie only and retains local quotations.
The shared credential gives both users the same permissions, without per-person
identity attribution. The chosen password supports 11 to 128 Unicode code points and is
checked exactly, including case, without trimming or normalization. Control
characters and unpaired surrogates are rejected. Native browser
WebCrypto derives 32 bytes using PBKDF2-SHA256 with 600,000 iterations and a fresh
random 16-byte public salt. Only the canonical base64url derived credential is
submitted over HTTPS. The Worker checks its HMAC after D1 throttling rather than
running the slow derivation within the Free CPU budget. The derived credential is
password-equivalent; no raw-password or old-verifier fallback exists. Real
passwords, derived credentials, signer keys and session tokens stay outside
source, logs and chat. See [CLOUDFLARE.md](CLOUDFLARE.md) for private preparation
and atomic code/secret deployment.

## Quotation-board delivery

The normal editor uses the private shared board for one searchable grid,
opening, partial saves and explicit replace/save-as-new choices. The earlier
in-memory design prototype has been retired. Vite alone does not run the board
API. See [QUOTATION-BOARD.md](QUOTATION-BOARD.md) for the implemented contract,
operational status and remaining device acceptance.
The quotation header logo opens the board without replacing the working copy.
Both that logo and the Tablero button always open the list at `#tablero`.
Trash has its own `#tablero/papelera` route. Direct links, reload and browser
Back/Forward restore the view identified by the hash. Search remains available
when returning to the list, while confirmations from the abandoned view close
without submitting or replaying a command.
Cards remain fully clickable with accessible action names, without a visible
"Abrir presupuesto" label.

## Private catalogue selection

No catalogue data is embedded in the public application. A configured private
endpoint loads the common catalogue automatically. Product selection stays in
the row editor and reviewed bulk entry. There is no personal catalogue manager
or manual file import/backup UI; existing local entries and prices are retained.
The product picker combines a category filter with SKU, brand, and name search,
ranks exact SKU matches first, and limits rendered
results for mobile use. The quotation product picker derives category options
from its available data. "Todas" clears the filter;
missing categories appear as "Sin clasificar". No provider taxonomy or automatic
category assignment is bundled. Manual concepts remain independent. Common loading
matches normalized supplier and SKU, preserves approved manual prices, and does
not change the current quotation's row values. Invalid or conflicting shared
records preserve the last valid local catalogue. See `CATALOG-IMPORT.md` for
the schema.

Catalogue sections suggest the ordering of choices. Equipment and extras can
both choose a product, including cables imported as equipment; the quotation row
keeps its selected section. Selected prices retain their own currencies.

Imported products start without a manually approved sale price. Supplier cost,
unapproved historical list/sale references, missing currency, zero, and unknown
dates remain distinct.
Only an explicitly confirmed list/sale reference with a known ARS or USD currency
and at most two decimals may be copied into an editable price. Confirmation copies
the reference amount and currency together. Costs and unknown roles/currencies
require manual pricing in the quotation. Provenance remains in private selection
and row details and compatible backup data, never in customer-facing descriptions
or images.

A reviewed private source can additionally supply an explicit `listPrice`, with
known ARS or USD currency, at most two decimals, `retail-list-before-discount`
basis, provenance and a provisional flag. This is distinct from a historical
reference; it is not inferred from one. A manual catalogue amount takes precedence.
Provisional historical list prices are labelled as such, before the supplier's
20% discount, and never presented as verified current prices. No supplier discount or
cost-to-sale conversion is applied automatically. Unknown commercial dates remain
unknown, regardless of file creation, extraction or import dates.

Catalogue selection snapshots the source document, optional kind/version/checksum,
supplier/SKU, stock, price basis, original amount and currency into private row
provenance. The row editor exposes it in a private details section and detects
manual amount, currency or included-state changes while retaining that original
trace. Source metadata never becomes customer description text. Manual changes
in the quotation do not edit the catalogue.

Optional stock snapshots and selection policies are active. `fresh-positive`
requires a positive unexpired observation; `historical-positive` also permits
positive historical stock provisionally. Both require a valid manual or reviewed
list price. Explicit selection blocks take precedence. Zero, negative, unknown,
stale or future stock cannot qualify. Entries remain visible in the product
picker through "Mostrar no habilitados", with quantity, age, source date and
a textual eligibility reason;
independent manual concepts remain available. Historical records can have unknown
observation dates and never become fresh at import time.
An explicit source `readAt` records transport evidence separately from supplier
freshness. Protected observations carrying this field become stale seven days
after that reading, or remain invalid if its timestamp is future or malformed.
Daily failures preserve the previous catalogue and all quotation amounts. No
download invents a supplier commercial date or a fresh stock observation.

The picker, bulk review and open quotation check availability again as time passes
and before image preparation or delivery. The latest matching catalogue snapshot
is authoritative for availability but never replaces a row's prices. A blocked
existing row remains editable and saved, but blocks image export. Historical
source details remain in the private selection and row provenance workflows;
there is no global historical-source banner above the template. Provisional
availability still adds only "Disponibilidad a confirmar." to the customer image,
without exposing stock quantities or source details.
This implements neither a Sheets connector nor stock reservations, deduction or
guaranteed availability. See `CATALOG-SOURCE-ROADMAP.md`.

## Reviewed bulk entry

The "Pegar codigos o nombres" button below the contact footer opens reviewed bulk
entry, which accepts up to 50 nonempty lines of 500 characters each,
one product code or name per line. It does not parse pasted quantities or prices
from extra columns. A unique exact SKU is preferred to a name; a unique exact
name can also be proposed. Partial searches and ambiguous exact matches always
require a choice, even when only one eligible search candidate remains. No fuzzy
inference chooses an unseen product.

For each line choose a catalogue candidate, an independent manual concept when
allowed, or skip it. Review editable quantity and section before applying.
Repeated queries and different queries selecting the same product require an
explicit repeat confirmation. An exact blocked product cannot be reintroduced
as a manual override. A new manual concept retains a pending price.
All decisions, row limits, unchanged catalogue baseline and current availability
are checked together before adding any rows. Cancelling or failing review leaves
the current quotation unchanged.

## Image download and sharing

Resolve blocking validation and availability issues, prepare a PNG, then choose
download or share. The image is drawn deterministically from
the validated quote using Canvas, the official logo and loaded fonts; no AI image
generation rewrites text or amounts. The share
action uses an already prepared File directly from a user gesture. If file
sharing is unavailable, download is the fallback. Cancellation preserves the
prepared image without sending or downloading it. Repeated sharing remains
possible. Opening or closing a share sheet does not establish recipient delivery.
Downloading or sharing does not clear or replace the current quotation. Edits,
rate changes or invalidated availability make a prepared image unusable until
preparation succeeds again. Fonts and logo must load within bounded waits; failure
reports an error instead of exporting missing branding or fallback typography.

## Verification and remaining acceptance

Run typecheck, lint, calculation/persistence/export tests, and build. Check mobile
and desktop layouts, long text, many rows, pending/zero/included states, decimal
input, invalid values, current-quotation recovery, catalogue cache preservation,
compatible backup helpers, legacy
catalogue extraction, manual discount selection/rounding/recovery, untouched
legacy-library bytes and frozen recovery rates,
concurrent-tab conflicts, corrupt storage, failed saves, reviewed bulk matching, stock expiry,
manual row trace, and share cancellation. Shared-board checks cover complete and
partial snapshots, source rebinding after save-as-new, atomic current-context and
pending-command recovery, explicit lost-response retry, concurrent edits,
server password/session gates, login limits, capacity failures, bounded D1 entry
snapshots and private operator export/recovery. A provider-level restore does not replace epoch-safe
application recovery.
Browser emulation is useful evidence but does not replace physical Android and
iPhone checks for PNG saving, Web Share, WhatsApp, and deployment access.

Earlier live PIN/session, private catalogue/exchange-rate reads and cross-session
save/open/replace/copy/conflict checks passed on the Workers Free/D1 host.
The later password transition also passed live native-form login, old PIN and
old-session rejection, and preservation of the existing board and catalogue.
Remaining acceptance includes user/Lucas shared-board access confirmation on
their actual devices, bounded backup retention, live source
access/freshness and physical-device checks. Local implementation does not
establish activation of external services. Shared-board category rename/delete
is not implemented in this block. Synchronized manual
catalogue prices, continuous coediting, accounts, CRM, inventory, invoicing, AI,
and automatic commercial rules remain outside V1.
Publishing requires the final authorized review; local checks
do not establish remote publication or production deployment.
