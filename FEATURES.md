# Tony's Life v5.0 — AUBBOOM — Features

**Owner:** TonyJuice420 "A.V"

**Co-Owner:** Aubboom "A.V"

A complete list of the features in the current Tony's Life v5.0 — AUBBOOM game. For the dated history of updates, see [CHANGELOG.md](CHANGELOG.md).

---

## 1. World, Exploration & Settlements

- **Account Login & 3-Slot Cloud Character Select:** Sign in / create an account (with auto-session restore across reloads and devices) or play as Guest. Signed-in accounts get a 3-slot PostgreSQL cloud character screen with 1-tap **Play** (Online Realm or Single Player), **+ Create New Character** (with tunic color & crest), **Delete** with confirmation, character-scoped cloud auto-saves, and **Switch Character** from Settings.
- **Single-Hit Taps & 🛑 Stop All:** with Auto Attack and Auto Distance OFF, tapping a creature makes one attack and stops, so creatures can be weakened safely for taming; with either auto mode ON, tapping keeps fighting continuously. **🛑 Stop All** stops every action your character is doing (attacking, chasing, walking, gathering, crafting, following) and turns off all Auto settings that are on (Auto Attack, Auto Distance, Auto Loot, Auto Craft, Auto Gather, Follow Creatures, Follow Player). It is available as its own standalone HUD button (shown by default on the left above the Actions Bar, draggable by ⋮⋮, and glowing red while an action or Auto setting is active), as the 🛑 Stop All button on the Actions tab of the Actions Bar (Single and Split modes, customizable with ⚙️ Edit), and with **Esc** on desktop. Show or hide the standalone button with the **🛑 Stop All Button** checkbox in the 🧩 HUD Layout drawer or Settings → 🧩 HUD Layout. A weakened creature stays selected for taming.
- **Online creature HP fix:** online hits are sent to the server again, so creatures in Online Realm play lose HP steadily and die normally instead of snapping back and appearing to heal too fast.
- **Weapon-Aware Auto-Attack & Auto Distance Attack:** Auto-Attack uses any equipped weapon (melee up close or distance weapon at range); Auto Distance Attack requires a distance weapon and holds a configurable tile distance (`3t`, `5t`, `7t`, or `Max` pill, synced with Settings slider). Unarmed or mismatched attempts warn cleanly in the Combat log.
- **360×360 tile world** in a gritty Tibia-style HD-2.5D view, with an optional 3D view.
- Many biomes, including Green Plains, Whispering Forest, Ironpeak Mountains, Frostpeak Tundra, Sunscorched Desert, Emerald Jungle, Farmland, Murky Bog, Ember Badlands, Crystal Ruins, Cursed Shadowlands, Coastal Harbor, Golden Savanna, Astral Highlands, and Ancient Catacombs.
- **3 towns spread across the map:** Eden, Hades, and Patmos (at least 213 tiles apart).
- **7 villages spread across the map:** Michael, Gabriel, Raphael, Uriel, Selaphiel, Jegudiel, and Barachiel (at least 93 tiles from each other and at least 89 tiles from any town).
- Rivers, bridges, roads, and town detail, with buildings and totems spaced so nothing overlaps.
- **Enterable building interiors** and **multi-floor underground dungeons**.
- **Aubboom Plaza** in Eden with the **Aubboom Wishing Fountain**. Using Interact at the fountain grants the **Aubboom Blessing**: +15% XP and +15% Loot Luck for 30 minutes.
- **🌀 Unlockable Town Waystones:** glowing rune obelisks in all 3 towns and 7 villages. Visiting a town unlocks its Waystone permanently (saved in local & PostgreSQL cloud saves; Eden unlocked by default) for fast travel (15–60g).
- Building name tags, blood, corpses, and skeletons after fights.
- Day/night cycle and weather (clear, rain, storm, snow, fog). Random weather changes happen every 8–16 hours.

## 2. Medieval Pubs & Tavern Games
- **One medieval-style pub in every town:** *The Golden Tankard Pub* (Eden), *The Ember & Ale Tavern* (Hades), and *The Salt & Anchor Pub* (Patmos).
- Half-timbered exteriors, glowing windows, hanging signs, and enterable plank-floor interiors with a hearth, a barkeep, and game tables.
- Pubs and pub interiors are **Protection Zones**.
- Walk up to a table and press **Interact** on the Skill bar to play.
- **Blackjack** with gold bets: Hit, Stand, Double Down, Split, and 3:2 payout on a natural blackjack.
- **Texas Hold'em** against 3 pub regulars: blinds, raise, all-in, full hand ranking, and Cash Out back to gold.
- **Two chess tables** per pub for 2 players:
  - The first player interacts, sets a gold wager, and plays White.
  - When a second player interacts and accepts Black, both chess windows open and stay in sync online.
  - **Tap a piece, then tap a square** to move, with legal moves highlighted.
  - Full rules: castling, en passant, promotion, check, and checkmate.
  - The winner receives 2× the wager.
  - Solo **Tavern AI** and **2-Player Local** modes are also available.

## 3. Combat, Monsters & Bosses
- **100+ creatures** (136 in the current game) across the biomes, each with its own level, behavior, and drop table.
- Wild monster spawns stay at least **12 tiles** outside every town and village border.
- Monsters can follow and chase players anywhere, including into town, without teleporting back. They drop aggro and deal no damage once a player is inside a Protection Zone, then walk back home.
- Visible weapon attacks (melee swings, bows, staffs) with combat effects, hit markers, miss/block/dodge, and combat sounds.
- **World bosses, boss raids, and horde raids** with countdowns and dedicated spawn points. Automatic server events happen only **1–3 times per 24 hours** (a random 8–24 hours apart).
- **Telegraphed boss attacks** that show where a boss is about to strike.
- **Auto-Attack** and **Auto-Attack Pro**: follow creatures, distance auto-attack with a 2–10 tile range slider, and a 🔔 alarm for low HP, PvP, or bosses.
- **Slayer Contracts**, **Bestiary**, and a **Bounty Board**.
- **Endless Scaling Rifts.**
- **Creature capture, taming, and summoning**, gated by the Summoning skill, with creature levels shown in names.
- Skills taught through picture-based studies at the School and **Class Master** buildings, unlocked by passing exams.
- Spells, runes, and many weapon types.

## 4. PvP, Protection Zones & Justice
- **Tibia-style open PvP:** towns and villages are mostly open to PvP.
- **Protection Zones** where PvP is disabled: Banks/Depots, Temples, Courthouses, owned houses, and pubs.
- **Level 1–10 Novice PvP Shield** for new players (can be opted out of).
- **White, Red, and Black skulls** for unjustified kills. Red skulls decay after 3 days and black skulls after 7 days.
- Red- and black-skull players drop their belongings on death. **Death loot bags** are visible to everyone and can be picked up.
- **Courthouse** hearings, expungement petitions, bail, and royal pardons for players. Random NPC-on-NPC arrests and court cases are turned off.
- **No-Skull Duel Ring** for duels without skull penalties.

## 5. Gathering, Crafting & Economy
- **Woodcutting, Mining, Fishing, and Foraging/Harvesting**, with hunting.
- **Easy Actions tab** (formerly Gather) for one-tap gathering, a nearby-resource indicator, forgiving taps, and Auto-Gather.
- **👁️ Look** button on the Actions page: highlights up to 14 interactive objects within 12 tiles with a ring and a name tag (for example "Oak Tree · Chop"). It runs only on your device, fades after 7 seconds or when tapped again, and sends nothing to the server.
- **✋ Interact on the Actions page:** a full-width Interact button under the Actions buttons does the same thing as the Interact button on the Skills page, so Interact works from both bars.
- **400+ items** (402 in the current game), all audited with names, descriptions, values, rarity, and sources.
- **Item Inspector** and searchable in-game **Item Encyclopedia / Cyclopedia** showing where items drop and what they craft into.
- Multi-use quantity slider for consumables.
- **Named regional stores** in every settlement, such as *Eden Ironworks & Provisions*, *Hades Apothecary & Sundries*, and *Patmos Caravan Goods & Spices*.
- NPC storefront crafting and recipes.
- **14 craftable dyes** that recolor armor, cloaks, weapons, and shields.
- **Gem socketing** and **+1 to +10 honing**.
- **Mounts** and **loot pets**.
- **Global Auction House.**
- **Direct player trading.**
- **Buyable houses** and **clan halls**, with foreclosure and council eviction votes.
- Local settlement currencies and exchange.

## 6. Clans, Social & Map Tools
- **Clans** (100% Clans naming across all UI, buildings, and world data) for up to **25 players**, with clan tags.
- **Shared Clan Vault**, **Clan Chat**, and **Clan War declarations**.
- **Capturable wilderness shrines** that give bonuses to the clan holding them.
- **Friends list** and **Groups / Party**, with chat invites.
- **Character and clan nicknames.**
- **Color-coded map markers** for group, clan, and death bags, plus shared markers that can be shared with clan or friends and removed.
- Minimap and full world map.
- **Stable interactive minimap:** one renderer, pre-baked terrain, and no idle redraw while standing still. Mouse wheel or **+** / **−** zooms from 1× to 6×, drag pans, **⌖** recenters on the player, a short click/tap sets a waypoint, and a small label shows the place and coordinates (for example `Eden · 73, 78`).
- Live multiplayer sync of social features through the shared realm server.

## 7. Customization, Cosmetics & Insignias
- **Cosmetic Totem** in town to customize the player, employees, and summons: sprites, themes, per-feature colors, opacity slider, and a live 4-direction preview.
- **100 original wearable insignias & family crests** in the Cosmetic Totem's **🛡️ Insignia & Crest** tab:
  - Crosses (12), Spiders & Snakes (14), Family Crests (26), Arms (16), Arcane & Nature (16), and Beasts (16).
  - Frames: None, Heater Shield, Roundel, Diamond, Banner, Laurel Wreath.
  - Emblem and field/trim colors, with heraldry swatches.
  - Placement: Chest Tabard, Cloak / Back, or Floating Shoulder.
  - Category filter, search, live preview, Apply & Save, and a **Wear on** choice for the player, employees, or summons.
- **Aubboom Starlight Aura** cosmetic.
- **Reserved owner and co-owner names** (Tony Juice, TonyJuice420, Juice, Aubboom, and spacing/capitalization variants) are protected for the owner and co-owner.
- Gear loadouts.

## 8. UI, Controls, Audio & Settings
- Plays in the browser on **PC, Android, and iPhone**.
- **iPhone & iOS Safari support:** compact square pop-out map docked below the HUD pill on phones, 16 px text fields so Safari does not zoom in, larger touch targets, readable chat with a sideways-scrolling tab strip above the skill bar, a skill-bar scroll cue, landscape notch / Dynamic Island clearance, cloud-save flush and 3D/audio recovery when returning from the background, an immersive Full-Screen mode for iPhone Safari, and keyboard-aware chat and login fields.
- **PC movement:** W / Up, S / Down, A / Left, D / Right, plus arrow keys.
- Touch controls and **two-finger pinch-to-zoom**.
- **Windows and HUD widgets can be moved, minimized, and closed**, and reopened from the 🧩 HUD drawer or Settings. Display modes: Full-Screen, Windowed, Minimized.
- **Minimap** that fills its whole window, including after drag-resizing.
- **Actions Bar** (formerly the Skills & Items bar) above the bottom Toolbar, with **Interact**, **Customize**, quick-use items, and **Aegis Heal**.
- **Actions Bar tabs:** each of the five tabs — ⚡ **Skills**, 🎒 **Items**, ✨ **Actions**, 🤖 **Auto**, and 🤝 **Friends/Group** — has its own **⚙️ Customize** button to assign, swap, add, remove, and reorder buttons (◀ ▶, ✕, ↺ Reset to Default), saved per character.
  - **Tab fix:** each tab shows only its own buttons when selected.
  - **◫ Split (2 Bars):** tap **◫ Split** on the Actions Bar (or turn on Split (2 Bars) in Settings → HUD Layout or the 🧩 HUD drawer) to see two sliding bars at once — side by side on desktop, stacked on iPhone. Each split bar has its own tab row and swipe, can show any of the five tabs, and keeps ×N counters and ⚙️ Edit. **▬ Single** returns to one bar without losing custom layouts. Saved per character, including cloud saves.
  - **Skills:** assign any learned School skill or known spell to a slot; unlearned skills show as locked.
  - **Items:** assign any usable or equippable item from the backpack — potions, food, bandages, utility items, scrolls, Taming Snare, Soul Crystal, Druid's Binding Orb, traps, tools, spell runes, dyes, and weapons, armor, shields, and accessories. Tapping the quick slot runs the same action as the Backpack (use, tame, study, dye, place, or equip/swap). Each button shows a **×N** counter of how many you carry, and dims at ×0 until you get the item again.
  - **Actions:** add actions not on the bar by default (Quick Heal, Backpack, Craft, World Map, Waystones, Market Board, Clans, Help, Switch Character, and more) and organize them.
  - **Auto:** Auto Attack, Auto Distance (3t / 5t / 7t / Max), Auto Loot, Auto Craft, Auto Gather, and Follow Creatures, plus optional Creatures / PvP Players targets and Auto Setup.
  - **Friends/Group:** Friends, Group, Follow, Add Friend, Invite, Whisper, and Trade, plus optional Nearby, Stop Follow, Market Board, Clans, Social Window, and Leave Group.
- **👣 Follow Player:** follow any nearby player — a friend, a group member, or a non-friend / non-group player (nearby adventurers in Single Player) — trailing about 1 tile behind. Stops on manual movement, with the Stop button on the 👣 Following pill, or automatically when the target leaves, enters a building, changes area, goes out of range, or you get stuck.
- **Easy Actions tab** (formerly Gather).
- **❓ Help glossary:** a **❓ Help** button at the end of the bottom Toolbar opens a searchable Help & Glossary window with 861 entries covering buttons and controls, creatures and monsters, items and resources, crafting recipes with exact combinations, quests and progression, and towns and activities (including Blackjack, Texas Hold'em, 2-player Chess, and the Aubboom Wishing Fountain). It has category pills, a result count, and closes with ×, Esc, or an outside tap. It runs only on your device.
- **🎒 Backpack (formerly Bag):** the inventory button on the Toolbar, the inventory window title, its Toolbar menu (Backpack & Inventory, Inventory / Backpack), tooltips, messages and the Help glossary now say **Backpack**. Ground **loot bags** and **death bags** keep their names. Internal save data is unchanged, so older saves load normally.
- **🪙 Currency display:** the Player Card shows your **total currency** in Gold Crowns with thousands separators (for example 1,250), even when the card is collapsed; hover or long-press for the carried vs. banked breakdown. The Backpack shows a currency strip with **Total Currency**, **Carried** and **Banked**. Both update live when gold changes (loot, shops, bank, trades, pub games, online updates, loading a save or switching characters). Tony's Life uses one currency, Gold Crowns.
- **🛡️ Equipped Items (in the Backpack):** a section inside the Backpack shows the Weapon, Shield, Armor and Accessory slots. Empty slots show a faint outline icon; equipped slots show the item icon, name, stat bonus and a rarity-colored border. A summary lists gear ATK / DEF (and Aether) plus total ATK / DEF. Tap an equipped item to inspect it, then **Unequip to Backpack** or **Item Details**. Equipping from the Backpack updates the section live.
- **6-hub bottom Toolbar:** 🎒 Backpack · ⚔️ Adventures · 🛡️ Social · 🏪 Economy · 🗺️ Map · ⚙️ Settings, plus the **🎥 Camera** menu (camera controls and Window / Minimize / Full-Screen).
- **Chat tabs** for 📜 All, Realm, Group, Invites, 📡 Server Events, 🐉 Raids & World, and ⚔️ Game Log. Alerts go to these tabs instead of popping up over the game, and every chat window includes a **🧹 Clear** button to clear the active tab independently.
- **Overhead HP and Mana/Aether bars** with show/hide and opacity options.
- Collapsible player info card and a button size slider.
- **Surface-based footsteps** that change with the ground: grass, dirt, stone, wood, bridges, dungeon stone, sand, snow, mud, and shallow water.
- Combat sound effects.
- **Music Options:** built-in multi-track music and a custom music URL, with volume controls.
- **Settings in 5 tabs:** 🎮 Gameplay, ✨ Visual Effects, 🧩 HUD Layout, 🎵 Audio & Music, and 👤 Account.
- **Show House & Building Exteriors** toggle.
- **Rules & Terms** window.
- Starter guide, daily mini-goals, login streak, and beginner hints.

## 9. Accounts, Multiplayer & Security
- **Single Player** (make a character and enter the realm) and **Join Realm** multiplayer on one shared server. Players join by web address, with no realm code.
- **Full Server-Authoritative Multiplayer Simulation:** when connected to **Join Realm**, overworld and dungeon monsters, PvE combat, shared atomic ground loot bags, tree/ore/forage resource node depletion, world clock, and 8–16 hour weather all run authoritatively on the server with spatial AOI filtering (while **Single Player** stays 100% local offline). Buildings and roofs automatically fade see-through when blocking you or another player, players inside the same building or dungeon see each other in 3D and 2D, and remote players smoothly interpolate with facing, walk animations, and equipped 3D gear colors.
- **See other online players:** everyone who uses **Join Realm** shares one realm. Other players appear as characters with name tags and as blue dots on the minimap, and their movement updates in real time. The same character name can be online on two different devices (for example two phones) and both players see each other; only a reconnect from the same device replaces its older connection.
- **Online status pill:** on phones, a small pill under the player card shows **Online · N online**, **Connecting…**, or **Solo · not online**. Desktop shows the same status and player count in the player card.
- **PostgreSQL accounts** with email and password, forgot/reset password, and cloud character saves on interactions and every hour.
- **Cross-device Sign In & Create Account:** sign in with either your email or your username (capitalization does not matter); stray spaces and invisible characters from phone keyboards are removed; Return / Go submits the form; Show / Hide password button; auto-capitalization and auto-correct are off on account fields; the account window stays usable above the iPhone keyboard and in landscape; slow server wake-ups are retried with a status message; Private Browsing with blocked storage still works for the visit.
- **2-layer anti-cheat:** client-side save checksums and runtime watchdog, plus server-side strike and speed-hack detection.
- **Administrator** tools for the owner's account, including data export and anti-cheat logs.
- Online 2-player chess table sync on the server.
- Server-hosted pages:
  - Changelog: `/changelog` (readable page) and `/CHANGELOG.md` (raw file)
  - Features: `/features` (readable page) and `/FEATURES.md` (raw file)

---

*Owner: TonyJuice420 "A.V" · Co-Owner: Aubboom "A.V"*

## Player Trading, Supporter Perks & Launch Polish
- **⚖️ Town Market Board:** shared PostgreSQL player-to-player trading available at every town/village plaza and under **Economy → Market Board** (Browse with instant search & categories, Sell non-quest items, Cancel active listings, and Claim earned gold).
- **⭐ Optional Supporter Perks (Non-Pay-to-Win):** strictly cosmetic & convenience perks (⭐ Supporter Badge & Gold Title, toggleable ✨ Golden Starlight Aura, and +12 bonus bank vault slots) configurable via `SUPPORTER_URL` with zero code changes.
- **📜 Terms · Privacy · Credits:** built-in 3-tab legal & open-source credits modal on the title screen and inside Settings.
