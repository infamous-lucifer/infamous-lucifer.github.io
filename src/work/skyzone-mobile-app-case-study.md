---
order: 2
title: "Skyzone Trampoline Park: Cross-Platform Mobile App Case Study"
metaTitle: "Skyzone Mobile App Case Study | WebSpero"
description: "Technical mobile app case study documenting WebSpero's React Native iOS and Android build for Skyzone, bridging live Roller POS API sync, MySQL rewards, WiFi kitchen printing, and polygon geofencing."
client: "Skyzone (via WebSpero)"
format: "Product Case Study"
industry: "Indoor Entertainment / Mobile App"
objective: "Translate complex POS integration and app architecture into a B2B engineering showcase"
liveDomain: "webspero.com"
liveUrl: "https://www.webspero.com/case-studies/skyzone-dev-case-study/"
highlightStat: "9+ App Modules"
cardHeadline: "React Native iOS & Android app synced live to Roller POS API and MySQL"
metrics:
  - value: "2"
    label: "Platforms Shipped (iOS & Android)"
  - value: "9+"
    label: "Live App Feature Modules"
  - value: "1"
    label: "Unified Data Layer (Roller + MySQL)"
  - value: "3"
    label: "Payment Methods (Apple Pay, Credit, Debit)"
visualCaption: "System architecture overview documented in the Skyzone mobile app case study."
visualSvg: |
  <svg viewBox="0 0 760 250" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Skyzone App Architecture Diagram">
    <rect x="16" y="16" width="728" height="218" rx="12" fill="var(--surface-alt)" stroke="var(--border)"/>
    <text x="40" y="48" font-size="12" font-weight="700" fill="var(--accent)" letter-spacing="1">SYSTEM ARCHITECTURE DOCUMENTED</text>
    <rect x="40" y="76" width="180" height="122" rx="10" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.5"/>
    <text x="58" y="106" font-size="14" font-weight="700" fill="var(--text)">React Native App</text>
    <text x="58" y="130" font-size="12" fill="var(--muted)">iOS &amp; Android Builds</text>
    <text x="58" y="150" font-size="12" fill="var(--muted)">Apple Pay &amp; Card SDK</text>
    <text x="58" y="170" font-size="12" fill="var(--muted)">Digital Waivers &amp; QR</text>
    <line x1="220" y1="137" x2="275" y2="137" stroke="var(--accent)" stroke-width="2"/>
    <rect x="275" y="76" width="205" height="122" rx="10" fill="var(--surface)" stroke="var(--border)" stroke-width="1.5"/>
    <text x="293" y="106" font-size="14" font-weight="700" fill="var(--text)">Node.js Middleware</text>
    <text x="293" y="130" font-size="12" fill="var(--muted)">Live Capacity Queries</text>
    <text x="293" y="150" font-size="12" fill="var(--muted)">Checkout Booking Locks</text>
    <text x="293" y="170" font-size="12" fill="var(--muted)">Printer Retry Queue</text>
    <line x1="480" y1="108" x2="535" y2="108" stroke="var(--accent)" stroke-width="2"/>
    <line x1="480" y1="166" x2="535" y2="166" stroke="var(--accent)" stroke-width="2"/>
    <rect x="535" y="76" width="185" height="54" rx="8" fill="var(--surface)" stroke="var(--border)"/>
    <text x="551" y="100" font-size="13" font-weight="700" fill="var(--text)">Roller POS API</text>
    <text x="551" y="118" font-size="11" fill="var(--muted)">Tickets, Parties, Memberships</text>
    <rect x="535" y="144" width="185" height="54" rx="8" fill="var(--surface)" stroke="var(--border)"/>
    <text x="551" y="168" font-size="13" font-weight="700" fill="var(--text)">MySQL + Firebase</text>
    <text x="551" y="186" font-size="11" fill="var(--muted)">Rewards, Geofences, FCM</text>
  </svg>
---

<div class="takeaways-box">
  <h2>Editorial &amp; Technical Writing Highlights</h2>
  <ul>
    <li><strong>Engineering-grade specificity:</strong> Explained real operational edge cases including Roller POS versus MySQL data ownership, short-lived checkout reservation locks, and noisy kitchen WiFi printer retry queues.</li>
    <li><strong>Structured for dual audiences:</strong> Opened with guest-facing outcomes (skipping front-desk queues) before moving into phased delivery, 9 feature modules, and deep technical notes for CTOs and product leads.</li>
    <li><strong>Vision-to-Delivered comparison matrix:</strong> Paired each original operational requirement side by side with the exact shipped engineering solution.</li>
  </ul>
</div>

## Turning a Technical Build Into a Persuasive Product Story

Most agency dev case studies stay stuck at surface-level feature lists. For Skyzone Trampoline Park, the real story sat in the integration layer: keeping a consumer React Native app in real-time sync with an existing Roller POS system while storing app-native features (loyalty points at $1 = 1 point, digital waivers, and FCM push tokens) in MySQL.

## Key Sections Written on the Live Page

- **Phased, Integration-First Process:** Walked prospective engineering clients through all eight delivery phases, from Roller endpoint discovery and database design through App Store and Google Play submission.
- **Nine Connected Feature Modules:** Documented onboarding and digital waivers, live time-slot jump ticket booking, membership sync, birthday party packages, in-park café ordering with WiFi kitchen printing, tiered rewards, and polygon geofencing.
- **Six Solved Engineering Challenges:** Broke down how the team prevented double-booking via MySQL checkout locks, stopped geofence false positives with polygon boundaries and server-side debouncing, and delivered sub-second café order updates via Firebase Realtime Database.
