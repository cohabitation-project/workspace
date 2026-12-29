# Reuse-First Architectural Audit

## Principle
Our innovation is intelligence, familiarity, continuity and multi-agent
orchestration — not reinventing contacts, SMS, storage or testing.

## What we built that already exists

### 1. Contact resolution and associations
**We built:** localStorage key-value pairs, progressive prefix matching,
manual disambiguation UI, in-memory contact cache.

**Android provides:**
- `ContactsContract` with full-text search, phonetic name matching,
  contact affinity scoring, and starred contacts
- `ContactsContract.CommonDataKinds.Nickname` for aliases
- `ContactsContract.Contacts.CONTENT_FILTER_URI` for type-ahead
- `ShortcutManager` contact shortcuts for frequently used contacts
- `Intent.ACTION_PICK` with `ContactsContract.Contacts.CONTENT_TYPE`
  for the native contact picker (handles all disambiguation)

**Reuse:** Replace our custom picker with `ACTION_PICK`. Replace
localStorage associations with `ContactsContract.Data` custom rows
or a Room database keyed by contact lookup URI (stable across syncs).

**License:** Android platform API — no additional dependency.

### 2. Persistent state and execution records
**We built:** SharedPreferences StringSet for sent IDs, in-memory
_smsStatus HashMap, in-memory _sentMessageIds, session-relative
objective counters.

**Android provides:**
- **Room** (SQLite ORM) — typed, versioned, queryable, transactional
- **DataStore** — proto/preferences with coroutines, type-safe
- **WorkManager** — persistent task queuing with retry and status
- `java.util.UUID.randomUUID()` — standard UUIDs

**Reuse:** Replace all SharedPreferences hacks with a Room database:
```
@Entity objectives(id UUID, action, channel, recipient, body, status,
                   created, resolved_number, message_id, carrier_status)
```
One table replaces: _smsStatus, _sentMessageIds, _commandLog,
_pendingCommands, localStorage sms_assoc_*, and the AnomalyState
in-memory LIFO stack.

**License:** AndroidX — Apache 2.0, already in our dependency chain.

### 3. SMS sending and delivery tracking
**We built:** SmsManager.sendTextMessage with inline BroadcastReceivers,
content provider writes, in-memory status tracking.

**Established patterns:**
- `SmsManager.sendTextMessage` is correct, but receivers should be
  registered in the manifest (not inline) for reliability
- `WorkManager` for SMS submission as a one-shot worker with retry
- Content provider write requires `Telephony.Sms.Sent.CONTENT_URI`
  and may need WRITE_SMS or default SMS app role
- Delivery reports via `SmsManager.STATUS_ON_ICC_SENT` are carrier-
  dependent and unreliable

**Key insight:** We should NOT try to become a full SMS app. Use
`ACTION_SENDTO` (the external composer) as the primary path and
offer direct send only as an opt-in acceleration for confirmed,
remembered contacts. The external composer handles conversation
history, delivery status, and all the edge cases we're reimplementing.

**License:** Android platform API.

### 4. Automated testing
**We built:** Console.log tests that run on device startup, manual
precheck.sh for syntax validation.

**Established frameworks:**
- **Espresso** — UI testing within the WebView
- **Robolectric** — JVM-based Android unit tests (no device needed)
- **JUnit 4** (already in our dependencies) — pure logic tests
- **MockWebServer** (OkHttp) — mock HTTP transport for interpreter tests
- **Mockito** — mock SmsManager, ContactsContract, etc.

**Reuse:** Move console.log tests to JUnit. Test parseMessageInstruction,
resolveReferences, classifyInput, interpretInstructions in pure JS
via a lightweight JS engine (Rhino/Nashorn) or as Android instrumented
tests. Mock the SMS transport for send/delivered callback testing.

**License:** JUnit (EPL), Mockito (MIT), OkHttp (Apache 2.0).

### 5. Open-source Android assistants
**Existing projects to study:**

| Project | What it does | License |
|---------|-------------|---------|
| Dicio | Open-source voice assistant for Android | GPL-3.0 |
| Kõnele | Speech recognition integration for Android | Apache 2.0 |
| Automation | Tasker-like automation with SMS/contacts | Apache 2.0 |
| Easer | Event-driven automation framework | GPL-3.0 |

**Key takeaway:** None of these combines on-device intelligence with
multi-agent orchestration. That's our actual contribution. The contacts,
SMS, and storage layers should be standard Android.

## Recommended architecture

```
┌─────────────────────────────────────────────────┐
│ OUR INNOVATION (keep building)                  │
│                                                 │
│ Voice capture → Objective state → Interpreter   │
│ Directory/Familiarity → Multi-agent orchestration│
│ Dell remote intelligence → Capability broker    │
│ Ambassador independent research                 │
└────────────────────┬────────────────────────────┘
                     │ calls
┌────────────────────▼────────────────────────────┐
│ ANDROID PLATFORM (reuse, don't rebuild)         │
│                                                 │
│ ContactsContract    → contact resolution        │
│ ACTION_PICK         → contact disambiguation    │
│ ACTION_SENDTO       → SMS composition           │
│ SmsManager          → direct send (opt-in only) │
│ Room                → persistent state/records  │
│ UUID                → unique identifiers        │
│ WorkManager         → reliable task execution   │
│ JUnit + Espresso    → automated testing         │
└─────────────────────────────────────────────────┘
```

## Migration priority

1. **UUID for objective IDs** — 5 minutes, fixes the collision bug permanently
2. **Room database** for execution records — replaces 4 separate storage hacks
3. **Native contact picker** (ACTION_PICK) — replaces our custom card UI
4. **JUnit tests** for parseMessageInstruction and state manager
5. **External SMS composer as primary path** — stop reimplementing SMS

## What NOT to change

- Voice capture pipeline (working, physically verified)
- Objective state manager logic (20/20 tests, sound architecture)
- Dell remote interpreter connection (working, TLS, authenticated)
- Ambassador (unchanged, independent)
- Approved artwork and launcher UI
- Directory/familiarity concept (but store in Room, not localStorage)
