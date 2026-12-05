# Category migration

Run `npm run migrate:categories` with the application's `MONGODB_URI` before deploying category administration. Take a database backup first and run during a product-edit maintenance window. The command is repeatable after interruption.

The migration seeds the previous category names, codes and public query slugs once, and links every product (including archived products) by `categoryId`. Existing category snapshots, product codes, option keys, prices, discounts, orders and images stay intact. Unknown category pairs become disabled legacy categories for review. Reruns never overwrite category edits or re-enable disabled/deleted categories. The SKU unique index must be established successfully before any migration writes; resolve historical duplicates explicitly if MongoDB reports an index conflict.

`categoryId` owns new associations. Localized product snapshots remain for compatibility with historical checkout and cart presentation readers; category-aware catalog/admin reads resolve current names and slugs from the shared category source. Category names/codes can change without rewriting product codes or public category slugs. Disabling preserves associations. Deleting an unused category creates a recoverable tombstone and retains its image and reserved code; referenced categories must be disabled instead.

New codes retain `PREFIX-0001` through `PREFIX-9999`. Atomic database counters start above existing codes, including archived and legacy no-dash codes. Allocation may leave gaps after failed creates, and the database unique index remains the final collision guard. Code previews are provisional until save.

Existing combined measurement keys round-trip unchanged when their parsed amount/unit are unchanged. Edited/new measurements serialize as `250 g`. Unrecognized units remain selectable and malformed legacy values are shown explicitly; leaving their measurement unchanged retains their original key. Deliberately changing a measurement changes that option key, as before.

Option and discount maps retain their BSON object shape. Mongoose uses explicit object validation and Map getters to support decimal keys such as `0.5 L`; no option-key migration is required. Application writes replace these maps as a whole to preserve decimal keys.
