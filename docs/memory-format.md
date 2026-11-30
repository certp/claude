# Memory tracking wire format V3

The localStorage key remains `ccprac.memory.v1` (key name is not the wire version). JSON export is minified. V1 and V2 are legacy wire formats; all new writes use V3.

```json
{"schema":"claude-cert-practice-memory","version":3,"questions":[[0,"1232"]],"streams":[[null,1700000000000,"AUEBAA=="]]}
```

The example is a legacy event with ID A, CCAF:1232, correct learning result, at the base timestamp.

## Dictionary and streams

- `questions`: pairs [certificate index, stable question ID string]; 0=ccaf, 1=ccao, 2=ccdf, 3=ccap (appended; existing indices unchanged). Removed question IDs are retained.
- `streams`: triples [writer ID encoded as standard padded Base64 (16 bytes), or null for legacy IDs; base epoch milliseconds; packed Base64 bytes]. Each stream is nonempty; an empty ledger has empty arrays.
- New IDs are `w<32 lowercase hex digits>_<10 lowercase base36 digits>`. A fresh random 128-bit writer is created lazily per page runtime; sequence starts at 1 and rotates writer before overflow. Old IDs that match this format retain exact identity.
- Each row begins with a positive sequence delta (initial sequence 0), or a legacy ID for a null writer. Legacy ID is a varint length (0 means 16 raw bytes representing lowercase hex; otherwise 1–128 ASCII bytes).
- Next is an unsigned varint header: question dictionary index × 8 + bit 2 (negative time delta) + bit 1 (exam) + bit 0 (correct).
- Final field is absolute timestamp delta as unsigned varint, relative to preceding row timestamp (initially stream base). Exact milliseconds and clock rollback are preserved.
- Unsigned base-128 varints use little-endian 7-bit groups, continuation bit 7. Values must be safe JS integers; overlong and truncated encodings are rejected.

## Migration and invariants

Decode and validate V1, V2, or V3 into the same logical immutable events before merging. Deduplicate by exact event ID; conflicting payloads reject the import. Statistics continue to use timestamp then ID, independent of stream order. Pending session journals retain IDs and recover without double counting. Migration atomically replaces localStorage only after successful validation; failures leave old data readable. Older app versions cannot read V3; no downgrade writer is provided.

No runtime libraries, native modules, compression streams, BigInt or recent typed-array Base64 methods. CI exercises modern Chromium, Firefox and WebKit, not historical Safari builds. Cross-device merge is lossless for supplied import files; simultaneous independent tabs modifying a single localStorage key are not serialized (existing limitation). History remains O(attempts).
