# Tony's Life v5.0 — AUBBOOM — Changelog

**Owner:** TonyJuice420 "A.V"

**Co-Owner:** Aubboom "A.V"

This file lists every completed update to Tony's Life, newest first. Dates and times are **Eastern Time (EST, UTC-5)** and come from the saved file timestamps and test results of each build (December 24–25, 2026).

For the full list of features in the current game, see [FEATURES.md](FEATURES.md).

---

## Sunday, December 27, 2026 — 7:10 PM EST
### 🎒 Bag Renamed to Backpack, Currency Display, and Equipped Items in the Backpack
- **Backpack:** the inventory is now called **Backpack** everywhere players see it: the Toolbar button and its ▾ menu (Backpack & Inventory, Inventory / Backpack), the inventory window title and section header (formerly Satchel), messages, tooltips, the keyboard guide, and the Help glossary. Ground **loot bags** and **death bags** keep their names. Internal names and save data are unchanged, so existing saves and cloud saves load exactly as before.
- **🪙 Currency on the Player Card:** a small gold-coin display on the Player Card shows your **total currency** in Gold Crowns with thousands separators (for example 1,250). The total is the gold you carry plus the gold banked at the Bank; hover or long-press for the carried vs. banked breakdown. It stays visible when the Player Card is collapsed, and on phones the online status pill moves just below it so they never overlap.
- **🪙 Currency in the Backpack:** a currency strip at the top of the Backpack shows **Total Currency**, **Carried** and **Banked**. Both displays update live whenever gold changes: loot, buying, selling, banking, trading, pub games, online server updates, loading a save, or switching characters.
- **🛡️ Equipped Items in the Backpack:** a new Equipped Items section inside the Backpack shows the Weapon, Shield, Armor and Accessory slots. Empty slots show a faint outline icon; equipped slots show the item icon, name, stat bonus and a border colored by rarity. A summary shows gear ATK / DEF (and Aether) and your total ATK / DEF. Tap an equipped item to inspect it, then **Unequip to Backpack** (blocked safely if the Backpack is full) or **Item Details**. Equipping an item from the Backpack updates the section right away.
- **Layout:** open windows now draw above the standalone 🛑 Stop All button, so it no longer covers the Backpack on iPhone. The old left-side capacity tag stays hidden after the rename.
- **Help:** the glossary entries now say Backpack, and new entries explain the Currency Display (Player Card), Currency (Backpack) and Equipped Items (Backpack).
- **Server:** `server.js` is unchanged.

## Sunday, December 27, 2026 — 6:20 PM EST
### 🛑 Fixed Online Creatures Healing Back Up, and New Standalone 🛑 Stop All HUD Button
- **Fixed creatures healing too fast online:** after the single-hit / Stop Attack update, creatures in **Online Realm** play took damage for a moment and then snapped back to their earlier HP, so they seemed to heal rapidly and never died. The Stop Attack module marked the creature attack function as already handled by the online combat module, which stopped that module from installing the wrapper that sends each hit to the server. Online hits only lowered creature HP on your own screen, and every server update (about 5 times a second) put the HP back. The online combat marker is no longer copied onto other wrappers, so online hits reach the server again and creatures lose HP steadily and die normally. Single Player was not affected. Because the online combat wrapper handles online hits itself without passing them down, the single-hit and stop checks underneath it were also moved above it, so a single tap with Auto Attack off and **Stop All** still stop further swings in Online Realm play.
- **🛑 Stop All (replaces Stop Attack):** the stop button is now **Stop All**. Pressing it stops every action your character is doing — attacking, chasing, walking, gathering, crafting and following — and by default turns off every Auto setting that is on: **Auto Attack**, **Auto Distance**, **Auto Loot**, **Auto Craft**, **Auto Gather**, **Follow Creatures** and **Follow Player**. A short message lists which Auto settings were turned off. A weakened creature stays selected so you can still tame it.
- **Standalone HUD button:** **🛑 Stop All** is now its own button on the game screen, shown by default on the left just above the Actions Bar, separate from the Actions Bar. It glows red while an action or Auto setting is active, and can be dragged by its **⋮⋮** grip. The **🛑 Stop All** button on the **✨ Actions** tab of the Actions Bar (Single and ◫ Split (2 Bars) modes, customizable with ⚙️ Edit) does the same thing, and **Esc** on desktop also runs Stop All when no window, drawer, menu or text box is open.
- **HUD checkbox:** a **🛑 Stop All Button** checkbox in the **🧩 HUD Layout** drawer and in **Settings → 🧩 HUD Layout** shows or hides the standalone button. The choice and the dragged position are saved.
- **Help:** the glossary's **Stop Attack** entry is now **Stop All**, a new **Stop All Button (HUD)** entry was added, and the Actions tab entry now lists Stop All.
- **Server:** `server.js` is unchanged; the fix is entirely in the game client.
- **Verified:** automated Chrome checks in Single Player and Online Realm, on desktop (1280×800) and iPhone (390×844), covering creature kills with Auto Attack on and off, HP snapback, taming a weakened creature, and Stop All behavior and checkboxes.

---

## Sunday, December 27, 2026 — 4:55 PM EST
### 🛑 Combat: Single-Hit Creature Taps (Auto Attack OFF) and Stop Attack
- **Single hit when Auto Attack is off:** with **Auto Attack** and **Auto Distance** both OFF, tapping or clicking a creature now makes **one** attack (your character walks into reach first if needed) and then stops, instead of swinging until the creature dies. This lets you weaken creatures safely for taming with the **Taming Snare**, **Soul Crystal**, or **Druid's Binding Orb**. Tap the creature again for another single hit. The weakened creature stays selected, and summons hold off while you are stopped so they do not finish it.
- **Auto still continuous:** with Auto Attack or Auto Distance ON, tapping a creature keeps fighting continuously as before, with the same weapon checks and 3t / 5t / 7t / Max distance rules.
- **🛑 Stop Attack:** new button on the **✨ Actions** tab of the **Actions Bar**, in both **Single** and **◫ Split (2 Bars)** modes, and in the Actions **⚙️ Edit** picker so it can be added, removed, or reordered. It cancels the current attack or chase immediately. If Auto Attack or Auto Distance is on, it will not re-engage until you tap a creature again or toggle Auto Attack / Auto Distance. The button glows red while you are attacking or chasing, and a short “Stopped attacking” message confirms it. Layouts saved before this update get the button once; removing it afterwards sticks.
- **Esc (desktop):** Esc stops attacking when no window, drawer, menu, or text box is open. If one is open, Esc still closes it as before.
- **Fixed attacks dealing no damage:** several modules each re-wrapped the creature attack function on a timer whenever their own marker was missing from the newest wrapper. Because each new wrapper only carried its own marker, they kept re-wrapping each other until every attack failed with a stack overflow, so swings could deal no damage. The markers are now kept on the current attack function, so attacks land normally.
- **Help:** added a **Stop Attack** glossary entry and noted single-hit taps under **Auto-Attack**.
- **Server:** `server.js` is unchanged; online attacks are still checked by the server one hit at a time, and stopping simply stops sending hits.
- **Verified:** automated Chrome checks on desktop (1280×800) and iPhone (390×844), plus the existing Actions Bar / Split checks.

## Sunday, December 27, 2026 — 3:45 PM EST
### ⚡ Actions Bar: Tab Visibility Fix, Split (2 Bars) Mode, and Renames
- **Fixed the tab offset bug:** selecting **⚡ Skills** showed the Items buttons, and selecting **🎒 Items** showed the Actions buttons. The Easy Gathering module adds its 3-page sliding CSS (track 300% wide, Items at −33.33%, Actions at −66.67%) only after the bar exists, which is later than the 5-page CSS from the customizable bars module. With equal CSS priority, the older 3-page track width and slide distances won, while the 5-page 20% page width stayed, so each page was only about 60% of the bar and the slide positions no longer lined up.
- **Root fix:** every page is now sized to exactly one bar width, and the bar slides by whole bar widths in pixels, so the position no longer depends on the track width or on which stylesheet loads last. In **Single** mode, each tab — ⚡ Skills, 🎒 Items, ✨ Actions, 🤖 Auto, 🤝 Friends/Group — shows only its own buttons. Swiping still slides between tabs.
- **◫ Split (2 Bars):** a **◫ Split** / **▬ Single** button on the bar's top row, plus a matching **Split (2 Bars)** toggle in **Settings → 🧩 HUD Layout** and the **🧩 HUD Layout** drawer. Split shows two independent sliding bars at once: side by side on desktop, stacked on iPhone so both stay full width and touch-friendly. Each split bar has its own numbered tab row (1 and 2) and can be swiped separately, and can show any of the five tabs (starts as Skills + Items, then remembers your pair). Buttons, ×N item counters, highlights, and each bar's **⚙️ Edit** Customize button work in both split bars. Switching back to Single keeps all custom slot layouts.
- **Saved per character** on the device and in cloud character saves.
- **Renamed:** the sliding Skills / Items / Actions bar is now the **Actions Bar** (its five tabs keep their names), and the bottom action toolbar is now the **Toolbar**, in the 🧩 HUD Layout drawer, Settings → HUD Layout, and the Help glossary. Help also gained entries for the Actions Bar, Split (2 Bars), and the Toolbar.
- **Verified:** automated Chrome checks on desktop (1280×800) and iPhone (390×844) measured each tab's buttons against the visible bar area, plus the existing customizable bars regression checks, with 0 page/console errors.

## Sunday, December 27, 2026 — 1:40 PM EST
### 🎒 Items Bar: Any Usable or Equippable Backpack Item Can Go in a Quick Slot
- **Fixed:** the Items bar **⚙️ Customize** picker only listed consumables (items with a use effect) and the utility kit, so **Taming Snare**, **Soul Crystal**, **Druid's Binding Orb**, traps, tools, dyes, runes, and gear could not be put on a quick slot.
- **Now assignable:** every backpack item that has a Use, Tame, Learn, Dye, or Equip action — potions, food, bandages, the utility kit (Lockpick, Torch, Town Recall Scroll, Aether Elixir), Taming Snare, Soul Crystal, Druid's Binding Orb, Game Snare Trap, Bear Trap, Fishing Rod, Woodcutter's Axe, Miner's Pick, spell runes, dyes, and equippable weapons, armor, shields, and accessories. Passive raw materials, gems, bait, and class job tools (which have no Use or Equip action in the Backpack) stay out.
- **Same action as the Backpack:** tapping a quick slot (or pressing its 1–5 hotkey on the Items bar) runs the item's real Backpack action — capture items try to tame your current target, weapons and armor equip or swap, runes are studied, dyes open that item's dye choices, traps are placed, the fishing rod casts, and the axe and pick start chopping or mining.
- The **×N counter** still updates live, dims at ×0, and lights back up when you get more.
- **Verified:** automated Chrome checks on desktop (1280×800) and iPhone (390×844), including assigning and using Taming Snare, Soul Crystal, and Druid's Binding Orb from quick slots.

### 💎 Credits: Logak (Jeff.S)
- The **Credits** tab of **📜 Terms · Privacy · Credits** now lists **Logak (Jeff.S)** as **Contributor · 20% S.H.**, alongside **Owner:** TonyJuice420 "A.V" and **Co-Owner:** Aubboom "A.V".

## Sunday, December 27, 2026 — 1:10 AM EST
### ⚙️ Customizable Skills, Items & Actions Bars + New Auto and Friends/Group Bars + 👣 Follow Player
- **Skills bar (`mod54-custom-bars.js`):** a **⚙️ Customize** button on the bar opens a slot-first menu. Pick a slot, then tap any **learned** School skill or **known** spell to assign or swap it; unlearned skills are listed separately as locked and cannot be assigned. ◀ ▶ reorder slots, ✕ clears a slot, and **↺ Reset to Default** restores the original layout. Customized slots keep their hotkeys 1–5, cooldown display, and cast behavior.
- **Items bar:** **⚙️ Customize** lists usable items from the player's backpack. Each item button shows a **×N counter** of how many the player carries (how many uses are left). At ×0 the slot dims but stays assigned, and it refills automatically when the item is picked up again.
- **Actions bar:** **⚙️ Customize** lets players add actions that are not on the bar by default (Quick Heal, Auto-Attack, Backpack, Character, Skills & Spells, Craft, Item Cyclopedia, World Map, Waystones, Market Board, Summons, Social, Clans, Slayer, Daily Goals, School, Help & Glossary, Menu, Switch Character), remove actions, and reorder them.
- **New 🤖 Auto bar:** Auto Attack, Auto Distance (with the 3t / 5t / 7t / Max distance pill), Auto Loot, Auto Craft, Auto Gather, and Follow Creatures, with optional Creatures / PvP Players target toggles and Auto Setup. Buttons highlight while on, and the weapon gates for Auto Attack and Auto Distance still apply. Its own Customize button adds, removes, and reorders options.
- **New 🤝 Friends/Group bar:** Friends, Group, Follow, Add Friend, Invite, Whisper, and Trade, with optional Nearby, Stop Follow, Market Board, Clans, Social Window, and Leave Group. Friends shows how many friends are nearby; Group shows pending invites or member count.
- **👣 Follow Player:** follow any nearby player — friends, group members, or players who are not friends or group members (nearby adventurers in Single Player). The picker lists **Friends nearby**, **Group members nearby**, and **Other nearby players**. The follower trails about 1 tile behind the target's path. Follow stops on manual movement, with the **Stop** button on the 👣 Following pill, or automatically when the target leaves, disconnects, enters a building, changes area, moves out of range, or the follower gets stuck.
- **Saved per character** on the player's device, including across reloads.
- **Design references:** RS3 / Tibia / FFXIV action bars (slot-first assignment, item counts, per-character layouts), WoW / Minecraft hotbars (stack-count badge, dimmed empty slot that refills), and player feedback on Follow in Tibia, OSRS, and WoW (manual movement should cancel Follow right away; followers getting stuck on obstacles; range limits).
- **Help glossary:** updated the Skills, Items, and Actions entries and added entries for Customize, the Auto bar, the Friends/Group bar, and Follow Player.
- **Verified:** 112/112 automated end-to-end Chrome checks passed across desktop (1280×800) and iPhone (390×844) with 0 page/console errors.

## Saturday, December 26, 2026 — 11:25 PM EST
### 👤 Reworked Account Login & 3-Slot Cloud Character Selection
- **Root Cause Fix (Returning Characters Now Load Properly):**
  - Fixed two bugs that caused returning players to be prompted to name a new character: clicking **Join Realm / Single Player** previously opened the local-only Hall of Names (`ACCT.chars`) instead of PostgreSQL cloud characters, and the old "Load Cloud Character" button called `applySnapshot()` while still on the title screen (when `P` was null and the game had not started yet).
- **MMO-Style Account & 3-Slot Cloud Character Select (`mod11-accounts-sql.js`):**
  - **Auto-Session Restore:** Returning players with a saved session automatically verify via `GET /api/auth/me` and land straight on their **3-Slot Cloud Character Select** screen—never prompted to create a new character unless they choose to.
  - **Clean Sign In / Create Account or Guest Flow:** Inline tabbed **Sign In**, **Create Account**, and **Forgot Password** (keeping all iPhone/cross-device hardening: case-insensitive email/username login, whitespace trimming, Show/Hide password toggle, Render cold-start retry) plus a dedicated **Play as Guest** option that preserves returning local guest characters (**Continue Guest** or **New Guest Character**).
  - **3-Slot Cloud Character Grid (`Your Characters (N / 3)`):** Shows each character's crest, tunic color, name, level, gold, current zone, and last-played time; auto-selects the most recently played character; supports 1-tap **Play** (Online Realm) or **Single Player**, **+ Create New Character** on empty slots, and safe **Delete** with confirmation dialog to free up a slot.
  - **Character-Scoped Cloud Saves & Switch Character:** Auto-saves every 60 seconds, on gameplay actions, on tab hide/close, and via **Save Now** directly to the active character's ID (`PUT /api/characters/:id/save`) so playing Character 2 never overwrites Character 1. Added **🔄 Switch Character** inside Settings → Account & Character.
- **Server Character CRUD APIs (`server.js`):**
  - Added `GET /api/auth/me`, `POST /api/characters`, `GET /api/characters/:id`, `PUT /api/characters/:id/save`, and `DELETE /api/characters/:id` (working on both PostgreSQL and local file-backed DB), with automatic slot/last-played migration for existing characters, strict 3-character cap per account (HTTP 409), and reserved owner name protection.
- **Verified:** 23/23 automated end-to-end Chrome CDP checks passed across desktop (1280×800) and iPhone (390×844) viewports with 0 page/console errors.

## Saturday, December 26, 2026 — 5:00 AM EST
### ⚔️ Weapon-Aware Auto-Attack, Auto Distance Attack & Distance Selector
- **Equipped Weapon Requirement (`mod53-weapon-gate.js`):**
  - **Auto-Attack** now checks for any equipped weapon and uses that weapon's stats and style—melee weapons close in and swing, while distance weapons (bows, crossbows, wands, staffs, slings, throwing weapons) automatically fire at range.
  - **Auto Distance Attack** requires an equipped distance weapon and holds the player's chosen attack distance (approaching if farther, kiting if closer, clamped to the weapon's max range).
  - **Combat Chat Warnings:** Trying to use Auto-Attack unarmed—or Auto Distance Attack without a distance weapon—keeps auto-attack off (or cleanly disables it if unequipped mid-fight) and posts a clear, rate-limited warning in the Combat log and ⚔️ Game Log.
- **Compact Distance Preset Control:** Added a compact distance pill beside Auto Distance Attack that cycles `3t → 5t → 7t → Max` (synced with the range slider in Settings and saved in `localStorage`).
- **Help Glossary Updated (`mod49-help-glossary.js`):** Updated the Auto-Attack and Auto Distance Attack entries to match the new weapon checks and distance selector.
- **Verified:** 81/81 automated Playwright checks passed across desktop, iPhone viewport, and Online Realm (unarmed, melee, bow/stave distance, distance preset cycling, and mid-fight unequip) with 0 JS/console errors.

## Saturday, December 26, 2026 — 3:45 AM EST
### 🌐 Full Server-Authoritative Multiplayer Simulation & 3D Visibility Overhaul
- **Server-Authoritative World Simulation (`server.js`):**
  - **Region-Aware 5 Hz Tick Loop:** Runs authoritative simulation only around active online players (38-tile active radius) and automatically sleeps at 0% idle CPU when 0 players are online.
  - **Authoritative Overworld & Dungeon Monsters:** Server spawns and drives monster patrol, aggro, chase, town safe-zone exclusion (no monsters entering or rubber-banding near towns), attack, HP, death, XP credit, and 45s respawns.
  - **Authoritative PvE Combat & Atomic Ground Loot:** Online attacks route through `mob_attack` / `mob_skill` intents with range, cooldown, and damage validation. Defeated monsters drop shared 3D/2D ground loot bags (`world_loot`) that any nearby player can see and pick up atomically (`pickup_loot`) with zero duplicate pickups.
  - **Authoritative Resource Nodes:** Harvesting trees and ore/forage nodes (`harvest_node`) syncs depletion and respawn timers across all nearby players.
  - **Shared World Clock & 8–16h Weather:** Server-authoritative time-of-day and weather (changing only every 8–16 hours) synced to all online players and persisted in PostgreSQL `world_state`.
  - **Spatial Interest Management (AOI):** Monsters, loot, resource nodes, and player updates are filtered to a 34-tile overworld AOI or exact matching interior/dungeon ID so phones stay smooth.
- **3D Visibility, Interiors & Full Remote Player Visuals (`mod52-auth-sim.js`, `mod10-threejs-3d.js`, `mod9-interiors-dungeons.js`, `mod51-online-presence.js`):**
  - **3D Building/Roof Occlusion Fix:** Buildings and HD roofs now smoothly fade see-through whenever they sit between the camera and either your character or a nearby remote player, with nameplates always rendered cleanly on top.
  - **Interior & Dungeon Multiplayer:** Remote players inside the same building or dungeon floor now render together in both 3D and 2D views, while players in other interiors are hidden from the overworld.
  - **Smooth 60 FPS Interpolation & Full Gear Sync:** Remote players smoothly glide between ticks, face their movement direction, animate walking limbs, and display their actual equipped 3D armor/cloak/weapon/shield colors.
  - **Single Player Untouched:** Single Player mode stays 100% local and offline with zero regressions.

---

## Saturday, December 26, 2026 — 2:04 AM EST
### 🌐 Online Players Can See Each Other (Same Character on Two Devices)
- **Fixed:** when the same character name was online on two devices (for example one account opened on two phones), the realm server treated the second login as a reconnect and disconnected the first. The disconnected phone reconnected automatically and disconnected the other one, so the two phones kept kicking each other off and neither ever saw the other player. Both phones still said "Online", which made it look like online play was broken.
- **Server:** each connection now has its own player id, and each browser sends a stable device id. A reconnect from the **same** device still replaces its older connection (no ghosts), but the same character name on a **different** device now stays online beside it. Position, join, and leave messages carry the player id, so two players with the same name are tracked separately.
- **Client:** other players are matched by player id instead of by name, so a player with the same name as you is no longer ignored. The 3D view also keeps a separate model for each online player, and if another player is standing on the exact same tile as you, they are drawn slightly to the side so both characters and name tags are visible.
- **Online status:** phones start with the compact player card, which hid the old online/solo line. A small status pill now shows under the player card on phones: **Online · N online**, **Connecting…**, or **Solo · not online** (Single Player). On desktop the existing status line shows the same accurate count, which now updates when players join or leave.
- Note: **Single Player** never connects to the realm. To see other players, both devices must use **Join Realm**.

## Saturday, December 26, 2026 — 1:25 AM EST
### ⚖️ Town Market Board, 🌀 Unlockable Town Waystones, ⭐ Supporter Perks & Launch Polish
- **⚖️ Town Market Board (Player Trading):**
  - Added an automatic PostgreSQL `market_listings` table (with local-DB fallback) and 6 REST endpoints in `server.js`: `GET /api/market/listings` (search & category filter), `POST /api/market/list`, `POST /api/market/buy` (atomic transaction preventing double-buys and self-buys), `POST /api/market/cancel`, `GET /api/market/mine`, and `POST /api/market/claim`.
  - Placed an original procedural **⚖️ Market Board** in every town and village plaza and added **⚖️ Market Board** to the **🏪 Economy** hub.
  - Features a 3-tab RPG modal (**Browse** with instant search & category pills, **Sell Item** for non-quest satchel items, and **My Listings & Earnings** to cancel listings or claim earned gold), plus a friendly sign-in prompt when offline.
- **🌀 Unlockable Town Waystones (Fast Travel):**
  - Placed an original procedural glowing rune obelisk (**🌀 Town Waystone**) near the plaza of every town and village (Eden, Hades, Patmos, Michael, Gabriel, Raphael, Uriel, Selaphiel, Jegudiel, and Barachiel).
  - Visiting a town or village automatically discovers and unlocks its Waystone (with a toast & chime) and saves it to both local and PostgreSQL cloud character saves. Eden is unlocked by default.
  - Interacting with or clicking any Waystone opens the **Town Waystones** fast-travel modal with distance-based gold fees (15–60g; free if already there) and clean teleportation.
- **⭐ Optional Supporter Perks (100% Cosmetic & Non-Pay-to-Win):**
  - Added optional `SUPPORTER_URL` server config (`GET /api/supporter/config`), `is_supporter` column on accounts (auto-enabled for Owner & Co-Owner accounts), and admin-protected `POST /api/admin/set-supporter` grant endpoint.
  - Added a subtle **⭐ Supporter** button on the title screen, Economy hub, and Settings opening the **Supporter Perks** modal with strictly cosmetic/convenience perks: **⭐ Supporter Badge & Gold Title**, toggleable **✨ Golden Starlight Aura**, and **+12 Bonus Bank Vault Slots** (24 → 36).
- **📜 Terms · Privacy · Credits & Clans Cleanup:**
  - Added a subtle **📜 Terms · Privacy · Credits** button on the title screen and inside Settings, opening a 3-tab modal covering Terms of Use (fair play & virtual-only pub games with no real-money gambling or cash-out), Privacy Policy (PostgreSQL storage, no email selling, under-13 parent permission note, deletion requests), and Open-Source Credits (Three.js, Google Fonts, ws, pg, nodemailer).
  - Updated legacy world/module wording (`"Necromancer's Crypt Guild"` → `"Necromancer's Crypt Clan"`, `"Alchemist Guild"` → `"Alchemist Clan"`, and crest tags) so 100% of the game uses **Clans**.
  - Registered Waystones and Market Boards with **✋ Interact** (both bars), **👁️ Look**, and **❓ Help** (now 864 entries).
- Verified live against `deploy-ninjaman/server.js` (all 14 Market Board & Supporter API assertions passed) and in headless Chrome on desktop (1280×800) and iPhone (390×844) with zero console errors or exceptions.

## Saturday, December 26, 2026 — 12:24 AM EST
### ❓ Help button & searchable glossary
- **❓ Help on the toolbar:** a new **❓ Help** button sits at the end of the bottom toolbar, after ⚙️ Settings. It fits with the other toolbar buttons on desktop (1280×800), iPhone portrait (390×844), and iPhone landscape (844×390), with no clipped labels or overlap.
- **Searchable Help window:** tapping Help opens **❓ Help & Glossary**, a dark RPG-styled window with a search bar at the top, a clear **×** inside the search bar, category pills (**All**, **Buttons & Controls**, **Creatures & Monsters**, **Items & Resources**, **Crafting & Recipes**, **Quests & Progression**, **Towns & Activities**), a result count such as "Showing 18 of 860 entries", and scrollable entry cards with a title, category badge, explanation, and details.
- **860 entries from the live game:** buttons and controls (toolbar, skill bar, Actions page, keyboard and touch controls), all 136 creatures plus world bosses, hunting grounds and loot pets, all 402 items with stats, sources, drops and uses, the four tree types and the decorative wildflower clusters, all 50 crafting recipes with exact ingredient combinations and skill levels, spells, School and Class Master skills, the Starter Guide quests, Daily Goals, achievements, mounts, Clans, housing, dungeons, raids, weather, PvP and skulls, taming, and progression guides, plus every town and village, buildings, pubs, the Aubboom Wishing Fountain, shrines, raid arenas, totems, biomes, and the pub games Blackjack, Texas Hold'em, and 2-Player Chess.
- **Search:** filters instantly as you type across titles, categories, descriptions, ingredients, drops, uses, and keywords. Search text is 16 px on phones so iOS Safari does not zoom in.
- **Closing:** close with the **×** button, the Esc key, or by tapping outside the window. The window scrolls smoothly on desktop and iPhone and follows the visible screen when the phone keyboard opens.
- **Clans wording:** Help always says Clans. A legacy building name is shown as "Necromancer's Crypt Clan".
- **No server load:** Help runs only on your device and sends nothing to the server. The glossary is built the first time Help is opened, and nothing runs while it is closed.
- Checked in headless Chrome on desktop, iPhone portrait, and iPhone landscape: no script errors; Help opened with 860 entries; searches for Look, craft, chess, Ridge Rat, Iron Sword, clan, and fountain filtered correctly; category pills filtered correctly; ×, Esc, and outside tap closed the window; no legacy clan wording and no network requests from Help.

## Friday, December 25, 2026 — 11:48 PM EST
### ✋ Interact on the Actions bar
- **Interact on both bars:** a new **✋ Interact** button sits on its own row directly under Chop Tree, Mine Ore, Fish, Forage, Auto, and Look on the **✨ Actions** page. The original Interact button on the Skills page stays where it was, so Interact works from both bars.
- **Same action:** the new button calls the same Interact handler as the Skills-page button, so it uses the nearest object the same way (Totem, Fountain, Fish, Tree, Ore, Herb, doors, loot, and so on). It also copies that button's live label and highlight when something is in range.
- **Fits cleanly:** the button spans the width of the Actions page under the six action buttons, so every button stays full size and easy to tap on desktop (1280×800) and iPhone (390×844 portrait and 844×390 landscape). No labels are clipped.
- Checked in headless Chrome: no script errors; tapping Interact on the Actions bar and on the Skills bar both triggered the nearby interaction; Look still turns on and off with no network requests.

## Friday, December 25, 2026 — 11:26 PM EST
### Actions tab & 👁️ Look highlight
- **Gather tab renamed to Actions:** the skill-bar tab that held Chop Tree, Mine Ore, Fish, Forage, and Auto is now **✨ Actions**. The same name is used in Customize Skill Bar and in the HUD widget list (Skills / Items / Actions Bar). Chop, Mine, Fish, Forage, Auto, and the nearby-resource pill work the same as before.
- **👁️ Look button** added at the end of the Actions page, on desktop and iPhone. Tapping it highlights nearby interactive objects with a light cyan ring and a floating name tag that says what the object is and what you can do with it, for example "Birch Tree · Chop", "Wild Herb · Forage", "Loose Stone · Pick Up", "The Golden Tankard Pub · Enter Pub", "Aubboom Wishing Fountain · Wish", or "Exit Door · Leave".
- **Close range only:** Look checks within 12 tiles of your character and shows at most the 14 closest objects. It rescans about every 0.4 seconds while it is on, and tags that would overlap are nudged upward. Tags and rings that sit under the HUD are hidden so they do not cover buttons.
- **Turns off by itself:** Look fades out after 7 seconds, or right away if you tap Look again. If nothing interactive is close by, a small message says "Nothing interactive close by."
- **No server load:** Look only reads the world already loaded on your device and draws simple page elements. It sends no requests to the server, and it does no work while it is off.
- The three white dots sometimes seen on or beside a tree are decorative wildflowers (three small dots, sometimes white, sometimes pink, yellow, or purple). They are scenery only and cannot be gathered.
- Checked in headless Chrome on desktop (1280×800) and iPhone (390×844): no script errors, the Actions tab and Look button are visible, Look turns on, toggles off, and expires, and no network requests were made while Look was on.

## Friday, December 25, 2026 — 10:56 PM EST
### Cross-device Sign In & Create Account fixes
- **Sign in with email or username:** the Sign In box only accepted the account email, so typing the username (any capitalization) failed with "Invalid email or password." Sign in now accepts either the email or the username, ignoring capitalization. The field is labeled **Email or Username**.
- **Phone keyboard quirks:** iPhone and Android keyboards can capitalize the first letter and add spaces, and copy/paste can include invisible characters. Emails and usernames are cleaned on the phone and on the server (spaces, non-breaking spaces, zero-width and direction marks removed; email matched case-insensitively, including older accounts stored with capital letters). Passwords are left exactly as typed.
- **Return / Go key:** pressing Return or the keyboard's Go key in the account window now submits Sign In, Create Account, Forgot Password, and Reset Password. Account fields turn off auto-capitalization, auto-correct, and spellcheck.
- **Show password:** a Show / Hide button next to password fields helps catch typing mistakes on phones.
- **Keyboard covering the button:** when the iPhone keyboard opened, the Sign In / Create Account button could sit under the keyboard, and a sticky **✕ Close** bar added to the account card covered the button on short screens (iPhone SE with the keyboard open, and landscape). The account window now follows the visible area above the keyboard, scrolls, keeps the button reachable, and the extra Close bar is hidden (the card already has its own ✕).
- **Landscape:** the top of the account card could be cut off on short landscape screens; the card now starts at the top and scrolls.
- **Slow server wake-up:** if the free Render server is waking up, the account window says so, waits longer, and retries once instead of immediately saying the server is unreachable.
- **Private Browsing:** when the browser blocks saved storage (for example iOS Private Browsing), the game now uses temporary in-memory storage instead of throwing errors, so sign up, sign in, and Join Realm keep working for that visit.
- Verified against a local copy of the server (no production accounts created) in headless Chrome on iPhone 16 (393×852), iPhone 16 Pro (402×874), iPhone SE (375×667), and desktop (1280×800), including spaced/capitalized input, username sign-in, Enter key, button taps, simulated Private Browsing, keyboard-height screens, and landscape. The iPhone HUD and minimap layout is unchanged.

## Friday, December 25, 2026 — 10:25 PM EST
### iPhone & iOS Safari fix pass
- **Pop-out map on phones:** the map window was stretched to 316×158 on iPhones because the canvas width followed its own bitmap size inside the shrink-to-fit window, and it covered the player card and sat under the top-right HUD pill. On phones the map is now a compact square (about 160×158) docked at the top-right, just below the HUD pill, with 0 px overlap with the player card, the HUD pill, and (in landscape) the skill bar. Side gaps inside the map stay 0 px, and drag-to-resize, zoom, pan, recenter, and waypoints still work with no idle redraws.
- **Map no longer hides on phones:** once the skill-bar tabs grew for touch, the skill bar passed 120 px tall and was mistaken for an open window, which hid the map. The skill bar is no longer treated as a window.
- **No Safari auto-zoom:** text fields, dropdowns, and other inputs use 16 px text on touch devices, including the character name, login, chat, settings, insignia search, and pub wager fields.
- **Bigger touch targets:** minimap **+** / **−** / **⌖** buttons are 32×32, map header buttons 30×34, window minimize/close/grip controls at least 32 px, the HUD pill 34 px tall, and the Resize checkbox 24 px.
- **Chat and skill bar:** on portrait phones the chat is wider, the "Realm chat · everyone here" header is no longer cut to "REA…" / "every…", the tab strip scrolls sideways as one row of pills, and the chat sits above the skill bar with 0 px overlap. In landscape the chat docks under the player card on the left, clear of the skill bar. The skill bar shows a right-edge fade and › cue when more buttons are off-screen.
- **Landscape safe areas:** left and right notch / Dynamic Island insets are applied to the player card, HUD pill, chat, map, and bars.
- **Backgrounding:** signed-in cloud saves flush when the page is hidden or closed (pagehide), only when the character changed since the last save. Lost 3D graphics contexts are recovered when returning from the background, and suspended game audio resumes on return and on the next touch.
- **Full-Screen on iPhone Safari:** when the browser has no page fullscreen, Camera → Full-Screen toggles an immersive view with an **Exit Full-Screen** pill. The on-screen keyboard keeps the active chat or login field visible, long-press no longer opens the iOS callout menu on the game canvas and HUD controls, and Settings has bottom padding so the last rows scroll above the Close bar.
- Verified in headless Chrome with an iOS 18.2 Safari user agent on iPhone SE (375×667), iPhone 15 (390×844), iPhone 15 landscape (844×390), and iPhone 15 Pro Max (430×932), plus desktop (1280×800), with zero console errors.

## Friday, December 25, 2026 — 9:49 PM EST
### Stable interactive minimap
- **Stopped the minimap reload/flicker:** the pop-out map was being painted by several loops at once. The older pop-out drawer redrew the whole terrain every animation frame as a square on the left side, while the later fill drawer stretched the world across the rectangle every 250 ms, so the two projections fought and left a seam. Custom map markers were also painted on top with the square projection. The pop-out layout also reset the map size every frame, fighting the drag-resize size, which made the map jump between sizes.
- **One renderer:** a single stable minimap now owns the HUD map canvas. The competing redraws are skipped. Terrain is baked once into an offscreen 360×360 image and only rebuilt if the world itself changes.
- **Calm while standing still:** the canvas backing size changes only when the integer pixel size changes. If the player, zoom, pan, window size, and waypoint have not changed, the map is not redrawn.
- **Interactive controls, in the style of classic RPG minimaps:** mouse-wheel zoom and compact **+** / **−** buttons (1× to 6×), drag to pan, a **⌖** recenter button that highlights when the view is away from the player, a short click/tap to set a waypoint (click the waypoint again or right-click to clear it), and a small readout such as `Eden · 73, 78`.
- **Full-window fill:** the map canvas fills the map window with 0 px side gaps, including after edge-drag resizing.
- Verified in headless Chromium on desktop (1280×800) and Android portrait (390×844) with zero console errors.

## Friday, December 25, 2026 — 7:35 AM EST
### Per-tab chat Clear button, audio/wall audit & deep lag fixes
- **Per-tab Chat Clear:** Added a compact **🧹 Clear** button to every chat window header (desktop and Android). Clicking it empties only the currently active tab (**All**, **Realm**, **Group**, **Invites**, **Server Events**, **Raids & World**, **Game Log**, or standalone Clan/Office/DM windows) — clearing its DOM, backing buffer, and unread badge so it stays empty when switching tabs without wiping any other tab.
- **Town walls & weather noises verified gone:** Confirmed zero stone town walls/palisades/gates in the build, updated stale "Town walls" wording in the Protection Zone help box, and silenced the legacy base-HTML background sine drone while keeping surface footsteps, combat/loot SFX, and the Music Options player intact.
- **Deep performance & lag overhaul:**
  - **Cached minimap terrain bitmap** (`mod41` + skipped redundant `mod5` redraw): replaced 129,600 per-tick `fillRect` calls with a cached 360×360 offscreen `ImageData` blit (55.9 ms spikes → ~0.05 ms, interval eased to 250 ms).
  - **Skipped hidden 2D isometric `render()` when 3D WebGL is active** (`tonys-life.html` base loop), eliminating double world rendering every frame.
  - **Three.js & HD sprite optimizations** (`mod10`, `mod18`): stopped per-frame `getBoundingClientRect()` reflows, capped mobile WebGL DPR to 1.25× (1.75× desktop), throttled static tree/building sync until moving >1.5 tiles, shared mob geometries, replaced per-frame 2,652-mob linear scans with O(1) references, and cached sprite texture uploads (~18 Hz HD loop).
  - **Timer & DOM observer cleanup** (`mod11`, `mod21`, `mod35`, `mod37`, `mod40`): removed `mod21`'s global `requestAnimationFrame` hijack, removed `mod35`/`mod37`'s redundant 60 fps RAF loops, and debounced unthrottled `MutationObserver` callbacks (-95% observer CPU, -70% timer CPU, +60% desktop FPS in software WebGL benchmarks).
- Verified on desktop (`1280×800`) and Android portrait (`390×844`) with zero syntax, console, or page errors.

## Friday, December 25, 2026 — 6:42 AM EST
### 100 wearable insignias & family crests
- Added **100 original insignias and crests** to the character skin options, in a new **🛡️ Insignia & Crest** tab of the Cosmetic Totem. All art is original procedural drawing inspired by classic heraldry and RPG tabards — no copied logos.
- Categories: **Crosses (12)**, **Spiders & Snakes (14)**, **Family Crests (26)**, **Arms (16)**, **Arcane & Nature (16)**, and **Beasts (16)**.
- Options: filter by category or search, **Wear Insignia** toggle, frames (**None, Heater Shield, Roundel, Diamond, Banner, Laurel Wreath**), emblem and field/trim colors with heraldry swatches, and placement (**Chest Tabard, Cloak / Back, Floating Shoulder**).
- Live preview on the character, **Apply & Save**, and a **Wear on** dropdown so crests can also go on employees and summons.
- Verified on desktop and Android. This build also includes everything listed below it.

## Friday, December 25, 2026 — 6:30 AM EST
### Spread-out towns & villages, specific store names, medieval pubs & table games
- **Settlements spread out** across the 360×360 map. The three towns (Eden, Hades, Patmos) are now at least **213 tiles** apart; the seven villages are at least **93 tiles** from each other and at least **89 tiles** from any town.
- **General stores renamed** to fit each settlement: *Eden Ironworks & Provisions*, *Hades Apothecary & Sundries*, *Patmos Caravan Goods & Spices*, *Michael Smelter's Supply Post*, *Gabriel Ice-Tackle & Provisions*, *Raphael Harvest & Farm Goods*, *Uriel Riverfront Bait & Trade*, *Selaphiel Wayfarer's Supply Post*, *Jegudiel Jungle Herbs & Sundries*, and *Barachiel Astral Curios & Gear*.
- **A medieval pub in every town:** *The Golden Tankard Pub* (Eden), *The Ember & Ale Tavern* (Hades), and *The Salt & Anchor Pub* (Patmos), with half-timbered exteriors, glowing windows, hanging signs, and enterable plank-floor interiors with a hearth, a barkeep, and game tables. Pubs and their interiors are Protection Zones. Open a table with the Skill bar **Interact** button.
- **Blackjack** with gold betting: Hit, Stand, Double Down, Split, and 3:2 on a natural blackjack.
- **Texas Hold'em** against 3 pub regulars, with blinds, raise, all-in, a full hand evaluator, and Cash Out back to gold.
- **Two chess tables per pub** for 2 players: the first player interacts, sets a gold wager, and takes White; when a second player interacts and accepts Black, both chess windows open. Moves are **tap piece → tap square** with legal-move highlights, full rules (castling, en passant, promotion, check/checkmate), and a 2× gold payout to the winner. Solo **Tavern AI** and **2-Player Local** modes included.
- **server.js** updated with the online chess table relay so two players stay in sync.

## Friday, December 25, 2026 — 6:19 AM EST
### Performance cleanup & slower server events
- **Removed weather ambient audio** and its Settings → Audio & Music toggle and volume slider, to reduce lag. Surface footsteps were kept.
- **Removed the stone town walls** (and their toggle and collision checks) that had been added earlier the same morning, returning towns to their lighter footprint.
- **Turned off random NPC-on-NPC charges, arrests, trials, fines, and jailings.** Player PvP skulls, court hearings, bail, and pardons still work.
- **Automatic raids, horde invasions, and world bosses** now happen only **1–3 times per 24 hours**: each one is scheduled a random **8–24 hours** after the previous one, and the schedule is saved across reloads.
- **Random weather changes** now happen every **8–16 hours** instead of every few minutes, also saved across reloads.
- Minimap now redraws only on its lightweight timer instead of every frame, and a safe-zone check that recalculated too often was fixed.

## Friday, December 25, 2026 — 5:54 AM EST
### Surface footsteps, full-fill minimap resize (plus walls & ambient audio, later removed)
- **Fixed walking sounds:** the old footstep was a tiny, nearly silent blip. Replaced with clear footsteps that **change with the ground**: grass, dirt, stone, wood interiors, bridges, dungeon stone, sand, snow, mud, and shallow water.
- **Minimap fills its window:** fixed the empty strips on the sides of the minimap. The map canvas now fills the whole minimap window before resizing, after dragging the bottom edge, and after dragging diagonally.
- Added weather ambient audio and stone town walls with 4 gates in this build. **Both were removed in the 6:19 AM EST performance update** at the owner's request.

## Friday, December 25, 2026 — 5:48 AM EST
### Duplicate controls removed & monster town rubber-banding fixed
- **Monsters no longer bounce at the town edge.** Removed the teleport that sent chasing monsters back a few paces; they can now follow and chase players anywhere, including into town.
- **Wild monster spawns moved** at least **12 tiles** outside every town and village border. Town raids, rifts, and the duel champion are not affected.
- When a player steps into a Protection Zone (Bank, Temple, Courthouse, or an owned House), monsters drop aggro, deal no damage, and walk back to their home spawn.
- Removed 11 dead HUD Layout / 🧩 HUD drawer toggles for prompts and banners that no longer exist, plus the older duplicate HUD checklist and its extra reset button.
- Removed old Window buttons from Visual Effects (now in the 🎥 Camera menu) and the dead on-screen zoom bar toggle.
- Removed duplicate shortcuts and menu entries (Friends list, Combat log, Events, duplicate Settings and HUD Layout items, and **Dyes & Gear** under Bag). Merged **Friends** and **Group / Party** into one **Friends & Group** entry.
- Fixed **Settings ▾ → Game Menu** closing right after it opened.
- World check confirmed no overlapping buildings or totems and no duplicate element IDs.

## Friday, December 25, 2026 — 4:34 AM EST
### 🎥 Camera toolbar menu
- Removed the floating camera bar and added a **🎥 Camera** button to the bottom toolbar.
- The Camera menu holds the camera controls plus **Window, Minimize, Full-Screen, and Normal** display modes.

## Friday, December 25, 2026 — 4:20 AM EST
### Zero pop-ups & clean MMO interface
- Center-screen toasts, banners, raid, boss, and server alerts no longer pop up over the game. They are sent to the chat tabs instead: **📡 Server Events**, **🐉 Raids & World**, and **⚔️ Game Log**.
- Bottom toolbar organized into **6 hubs**: 🎒 Bag · ⚔️ Adventures · 🛡️ Social · 🏪 Economy · 🗺️ Map · ⚙️ Settings.

## Friday, December 25, 2026 — 4:11 AM EST
### Skill bar Interact & Customize, resizable minimap
- Added an **Interact** button to the Skill bar for nearby objects (fountain, tables, doors, and more).
- Added **Customize** for the Skill bar, and made the Skill bar translucent.
- Minimap made about 10% smaller by default, with **drag-to-resize** and a resize toggle.

## Friday, December 25, 2026 — 3:57 AM EST
### Skill bar Heal
- Added **Aegis Heal** to the Skills & Items bar: restores 30% of max HP and grants a short protective shield.

## Friday, December 25, 2026 — 3:46 AM EST
### Overhead HP/Mana bars, clean 5-tab Settings, shared map markers & nicknames
- **Overhead HP and Mana/Aether bars** above characters in both 2D and 3D, with show/hide per category and an opacity control.
- **Settings reorganized into 5 tabs:** 🎮 Gameplay, ✨ Visual Effects, 🧩 HUD Layout, 🎵 Audio & Music, and 👤 Account.
- **Color-coded shared map markers** that can be shared with clan or friends and removed.
- **Character and clan nicknames.**
- Polish pack: button size slider, **Level 1–10 Novice PvP Shield**, clan war declarations, 25-player clan cap, gear loadouts, daily mini-goals and login streak, beginner hints, and biome drops.

## Friday, December 25, 2026 — 3:15 AM EST
### Movable windows & chat event tabs
- Every window and modal can be **moved, minimized, and closed**, with a 🧩 HUD drawer to reopen anything.
- **Two-finger pinch-to-zoom** on touch screens.
- New chat tabs: **📡 Server Events** (warnings, system, and server notices) and **🐉 Raids & World** (raids, bosses, weather, shrines).

## Friday, December 25, 2026 — 2:56 AM EST
### Easy Gather tab
- Added a **Gather** tab for one-tap **Chop, Mine, Fish, and Forage**, with a nearby-resource indicator and forgiving taps.

## Friday, December 25, 2026 — 2:31 AM EST
### Auto-Attack Pro & Administrator account
- **Auto-Attack Pro:** follow creatures, distance auto-attack with a range slider (2–10 tiles), and a 🔔 alarm for low HP, PvP, or bosses.
- The owner's account is the in-game **Administrator**, with admin tools on the server.

## Friday, December 25, 2026 — 1:37 AM EST
### House & building exteriors toggle, movable HUD widgets
- Restored visible house and building exteriors and added **Settings → Visual Effects → Show House & Building Exteriors**.
- HUD widgets can be moved, minimized, and closed, and reopened from Settings.

## Friday, December 25, 2026 — 12:58 AM EST
### House visuals restored
- Fixed houses and buildings that had stopped showing their exteriors (module saved 12:58 AM EST; checked on desktop and Android by 1:37 AM EST).

## Friday, December 25, 2026 — 12:45 AM EST
### Music, Rules & Terms, Aubboom Plaza & Wishing Fountain, reserved names
- **Music Options:** multi-track built-in music plus a custom music URL.
- **Rules & Terms** window.
- **AUBBOOM** subtitle and crest on the title screen.
- **Aubboom Plaza** in Eden with the **Aubboom Wishing Fountain**: grants the Aubboom Blessing (+15% XP and +15% Loot Luck for 30 minutes).
- **Aubboom Starlight Aura** cosmetic.
- **Reserved owner and co-owner names** (Tony Juice, TonyJuice420, Juice, Aubboom, and spacing/capitalization variants) can only be used by the owner and co-owner.

## Friday, December 25, 2026 — 12:33 AM EST
### Slayer Contracts, Bestiary, Endless Rifts & Clans
- **Slayer Contracts** and **Bestiary**.
- **Endless Scaling Rifts.**
- **Clans** with clan tags, shared clan vault, clan chat, and **capturable wilderness shrines**.

## Friday, December 25, 2026 — 12:22 AM EST
### Protection Zones, open-town PvP, duels & trading
- Tibia-style **Protection Zones** around Banks/Depots, Temples, and Courthouses, plus owned houses.
- Towns are otherwise **open PvP**.
- **No-Skull Duel Ring** and **direct player trading**.

## Thursday, December 24, 2026 — 11:28 PM EST
### Cosmetic Totem & creature taming
- **Cosmetic Totem** in town to customize the character, employees, and summons: sprites, themes, per-feature colors, opacity slider, and live 4-direction preview.
- **Creature capture, taming, and summoning**, gated by the Summoning skill.

## Thursday, December 24, 2026 — 11:05 PM EST
### Menus, full world map & accounts polish
- Menu and window fixes, full world map improvements, and account sign-in / save controls moved into Settings.

## Thursday, December 24, 2026 — 10:23 PM EST
### Android HUD & movable map
- Cleaner Android HUD, collapsible player info card, and a movable minimap.

## Thursday, December 24, 2026 — 7:18 PM EST
### Tibia-style sprites, bottom dock & visible weapon attacks
- **Tibia-style 3/4 pixel-art sprites** and a clearer bottom dock with a categorized menu drawer.
- **Visible weapon attacks** (swings, bows, staffs) for local and remote players.

## Thursday, December 24, 2026 — 6:38 AM EST
### Core v5.0 launch (HD-2.5D)
- Tony's Life v5.0 with the gritty Astonia/Tibia-style HD art, a bigger world with rivers, bridges, and town detail, Fishing & Hunting, and detailed creatures.
- Expanded weapons, items, spells, and **90+ biome creatures** with unique drops; School picture studies and exams; Tibia-style open PvP skulls and world-visible loot bags; blood, corpses, and skeletons; dyes and NPC crafting; groups, friends, and map markers.
- Enterable building interiors and multi-floor dungeons; court hearings, skull decay, and pardons; item encyclopedia; combat effects and sounds; anti-cheat; class masters; PC WASD/arrow movement.
- Multiplayer server with **Single Player** and **Join Realm**, PostgreSQL accounts (email, password, password reset), and cloud auto-save.
- Server deploy folder prepared at 8:00 AM EST for Render.

---

*Owner: TonyJuice420 "A.V" · Co-Owner: Aubboom "A.V"*
