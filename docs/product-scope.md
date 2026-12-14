# Bookaah — Product scope v1.6

AI SMS booking assistant for independent sex workers. Mobile web app (PWA).

Prepared for Sam Rettke · 11 December 2026 · Status: agreed scope for version 1 build

## 1. Overview

Bookaah is a mobile web app (PWA) built for independent sex workers. It gives each provider their own Australian mobile number and an AI that answers client texts, offers available times, takes bookings, sends reminders and keeps a shared attendance record across the network. The provider can take over any conversation at any time.

### Who it is for

- Independent sex workers operating lawfully in their state, who take bookings by text.
- Bookaah is built for this industry only. Other industries are out of scope.

### Design principle

Anyone must be able to use it without training. Six screens, big buttons, one main switch on the home screen, and every setting explained in one line of plain English.

### Brand

- Brand: **Bookaah** (final).

## 2. How it works

1. Provider signs up, pays $200 (number setup + first week) and receives a dedicated Australian 04 mobile number.
1. Provider enters working name, tone of voice, services and prices, working hours and safety contact.
1. Clients text the number. The AI replies in the provider’s voice with availability, takes the booking, captures an address for outcalls and texts the client an hour before to confirm.
1. The provider is texted on their own phone about new, confirmed and cancelled bookings, and can take over any conversation in the app.
1. After each booking the provider taps whether the client showed and rates them green, orange or red. These feed a shared traffic-light history visible next to every number.

## 3. Sign-up and onboarding

A step-by-step setup with a progress bar. Each step can be skipped and finished later, except those marked required.

| Step                  | What the user enters                                                                                      | Notes                                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1. Account            | Email, password, primary mobile number (required)                                                         | Primary mobile receives booking alerts, credit warnings and I’m Safe prompts.                                             |
| 2. Names              | Working name (required)<br>Booking assistant name (optional)                                              | Assistant name is only revealed if a client specifically asks if they are talking to an agency or booker (see section 6). |
| 3. Tone of voice      | Option A: describe your style<br>Option B: paste ~5 past exchanges                                        | See section 3.1.                                                                                                          |
| 4. Services           | Build each service: what’s included and extras (picked from the list), lengths, incall and outcall prices | Optional, but highly recommended. See section 4.4.                                                                        |
| 5. Working hours      | Weekly hours, buffer between bookings                                                                     | Can be changed any time.                                                                                                  |
| 6. Safety             | Emergency contact name and mobile, I’m Safe on/off                                                        | Contact gets a one-time text explaining the alerts.                                                                       |
| 7. Personal link      | URL to send clients who want more info                                                                    | Optional. E.g. their directory listing.                                                                                   |
| 8. Pay and get number | $200 payment                                                                                              | Number assigned instantly. Ready to share.                                                                                |

### 3.1 Tone of voice

- **Option A — describe your style:** quick questions (short or chatty, emojis yes/no, pet names such as “hun”, formal or casual) plus a free-text box.
- **Option B — paste examples:** around 5 real exchanges, each with the client’s message and the user’s reply. Phone numbers are stripped automatically before saving.
- **Test it:** the app shows sample replies (e.g. “Are you free tonight?”) with 👍 / 👎 so the user can fine-tune before going live. Editable any time in Settings.

## 4. The app: six screens

### 4.1 Home

- One large status switch: **Working now** · **Off** · **AI paused**.
- Today’s bookings, each marked **Booked** or **Confirmed**, with quick buttons: Arrived, Running late, Cancel, No-show.
- Tasks waiting: “Did they show?” and “Rate client” prompts, approval requests for red or out-of-hours bookings.
- Credit meter (e.g. “640 credits · 4 days left”) and a Top up button.
- **Message clients** button: send to all clients or a filtered group (section 9).

### 4.2 Messages

- All conversations, like a normal SMS app, each with a traffic-light dot.
- AI on/off per conversation, plus a master switch for all.
- User can write and send their own message to any number at any time.
- Microphone button for voice-to-text (section 13).
- A pinned **Me** conversation holds texts between the user’s primary mobile and their Bookaah number (section 7).
- Messages show the time they were sent, under day and time headings, e.g. “Today 9:02 am”.
- When a booking is made or confirmed, a card appears in the conversation, e.g. “Booked · Today · 12–1 pm · $400”, with a link to the booking in the calendar.

### 4.3 Calendar

- Weekly working hours plus one-off days off and changes.
- Bookings fill the calendar automatically. Each shows the time, client name, service, any extras and the total, taken from Services (section 4.4), e.g. “12–1 pm · Tom · Standard · 1 hr · Incall · $400” or “Standard + BBBJ · 1 hr · Incall · $500”, with the client’s traffic-light dot and a **Booked** or **Confirmed** tag (section 10).
- Breaks between bookings, as the user sets them (e.g. 15, 30 or 60 minutes), shown in the calendar.
- **Location for each working period** (e.g. Perth this week, Melbourne next week), with how the AI describes it to clients (e.g. “in the city at my apartment”). Enquiries that come in for that period are saved to that location, which powers touring filters (section 4.5).

### 4.4 Services

Each user builds their own services, so the AI can answer any “Do you do…?” question exactly and price every booking.

The Services screen (also sign-up step 4) opens with this note:

> **Completing this is optional, but highly recommended.** It lets your AI assistant answer clients’ messages with ease, so clients book faster and you know which services are booked in advance.

If no services are set up yet, the AI still offers free times, but passes any question about services or prices to the user.

- **Each service has:** a name (typed, or picked from suggestions such as Standard, GFE, PSE, Dinner date or Overnight), a one-line description the AI uses to explain it, Incall and/or Outcall, and lengths with **separate incall and outcall prices**.
- **What’s included:** “Add from list” opens a dropdown of every service and acronym (section 4.4.1), searchable by name or acronym, e.g. DFK, GFE or Greek. Each pick is added to the service as **Included**.
- **Extras:** the same dropdown, set to “Add as extra”, adds items with a price for this service, e.g. BBBJ +$100 on Standard. One item can be included in one service and an extra in another.
- **Not added means not offered** in that service. If an item isn’t in any service, the AI says it isn’t offered.
- **Add your own:** anything missing can be typed in and added as included or extra.
- **Copy from another service:** e.g. start GFE from Standard, then add or remove items.
- **Who I see:** men, women, couples, trans and non-binary clients, clients with disability, first-timers, mature clients. Each is on or off; the AI politely declines anyone switched off.
- **Fees on every booking:** travel, after 11 pm, short notice, hotel room, each with a price.
- **The booking card** shows the service, extras and total, e.g. “3:30–4:30 pm · Dave · Standard + BBBJ · 1 hr · Incall · $500”.

Example set-up (sample prices):

| Service  | Included                                                             | Extras                    | 1 hr incall / outcall |
| -------- | -------------------------------------------------------------------- | ------------------------- | --------------------- |
| Standard | Kissing, DFK, massage, oral with protection (CBJ), oral on me (DATY) | BBBJ +$100                | $400 / $450           |
| GFE      | Everything in Standard, plus BBBJ                                    | Greek +$200, costume +$50 | $500 / $550           |
| PSE      | Everything in GFE, plus kinky fun, slapping, hair pulling and Greek  | Extra 30 min +$300        | $600 / $650           |

> **Services without protection:** items flagged “No protection” in the list are switched off automatically for any booking located where they are an offence (the ACT, plus any state the lawyer adds), including when the user is touring there. The AI never offers them for those bookings, and the service screen shows a note on any flagged item.

#### 4.4.1 The list: all services and acronyms

This is the dropdown built into the app (60 items). Clients use these acronyms and words in their texts, so the AI recognises them too.

| Category               | Service                         | Acronyms and client words | Flag          |
| ---------------------- | ------------------------------- | ------------------------- | ------------- |
| **Kissing**            | Light kissing                   | LFK, kissing, pecks       |               |
|                        | Deep French kissing             | DFK, FK, French kissing   |               |
| **Oral**               | Oral with protection            | CBJ, OWC, covered oral    |               |
|                        | Oral without protection         | BBBJ, OWO, natural        | No protection |
|                        | Oral to completion              | BBBJTC, CIM               | No protection |
|                        | Swallow                         | CIMWS                     | No protection |
|                        | Deep throat                     | DT                        |               |
|                        | Finish on face                  | COF, facial               |               |
|                        | Finish on body                  | COB                       |               |
|                        | Oral on me                      | DATY, going down          |               |
|                        | 69                              | 69, sixty-nine            |               |
|                        | Rimming (I give)                | Rim, rimming              | No protection |
|                        | Rimming (I receive)             | Rim me                    | No protection |
| **Full service**       | Full service                    | FS                        |               |
|                        | Full service without protection | BBFS, bareback            | No protection |
|                        | More than one finish            | MSOG                      |               |
|                        | Greek                           | A-level, anal             |               |
| **Hands and toys**     | Hand relief                     | HJ, hand release          |               |
|                        | Toys on me                      | Toys                      |               |
|                        | Toys on you                     | Toys                      |               |
|                        | Strap-on                        | Pegging                   |               |
|                        | Prostate massage                | P-spot                    |               |
|                        | Squirting                       | Squirt                    |               |
| **Massage**            | Massage                         | Rub                       |               |
|                        | Sensual massage                 | Sensual                   |               |
|                        | Body-to-body                    | B2B, body slide           |               |
|                        | Nuru massage                    | Nuru                      |               |
|                        | Tantric massage                 | Tantra                    |               |
|                        | Lingam massage                  | Lingam                    |               |
|                        | Massage with release            | HE, happy ending          |               |
|                        | Four-hands massage              | 4 hands, duo massage      |               |
| **Kink and fetish**    | Kinky fun                       | Kink, kinky               |               |
|                        | Domination                      | Dom, domme, femdom        |               |
|                        | Submission                      | Sub                       |               |
|                        | Light bondage                   | Restraints, tie up        |               |
|                        | Spanking                        | Spank                     |               |
|                        | Slapping                        | Slap                      |               |
|                        | Hair pulling                    | Hair pull                 |               |
|                        | Role play (adult scenarios)     | RP                        |               |
|                        | Dirty talk                      | Talk dirty                |               |
|                        | Foot fetish                     | Feet, foot worship        |               |
|                        | Golden shower                   | GS, WS, watersports       |               |
|                        | Fetish wear                     | Latex, leather, PVC       |               |
|                        | Cross-dressing                  | CD                        |               |
|                        | Other fetish                    | Describe it               |               |
| **Experience**         | Girlfriend experience           | GFE                       |               |
|                        | Boyfriend experience            | BFE                       |               |
|                        | Porn star experience            | PSE                       |               |
|                        | Slow and sensual                | Unrushed                  |               |
|                        | Strip tease                     | Strip                     |               |
|                        | Lap dance                       | Lap dance                 |               |
|                        | Lingerie request                | Stockings, heels          |               |
|                        | Costume or uniform              | Costume, uniform          |               |
|                        | Shower together                 | Shower                    |               |
|                        | Bath or spa together            | Spa                       |               |
|                        | Photos or filming               | Agreed in advance         |               |
| **Couples and groups** | Couples                         | MF couple                 |               |
|                        | Duo with another provider       | Duo, FFM                  |               |
|                        | Bi duo                          | Bi                        |               |
|                        | Threesome                       | MFM, FFM, 3some           |               |

**Service names to pick from:** Standard, GFE, BFE, PSE, Incall (IC), Outcall (OC), Dinner date, Social date, Overnight (ON), Weekend, Fly me to you (FMTY), Travel companion, Couples booking, Duo, Non-sexual companionship, Video call (cam), Phone call, Text chat (sexting).

**Fees:** extra time (per 15 or 30 min), travel fee (outcalls), after 11 pm, short notice, hotel room.

**Left out on purpose:** anything involving minors or school role play, drugs, breath play and non-consensual play. Items users add themselves are checked against a blocked-words list, and anything matching a flagged item is flagged too.

#### 4.4.2 How the AI answers

- It matches the client’s words to an item using the acronyms above, then checks the user’s services, e.g. “Do you do BBBJ?” → “Yes, it’s included in my GFE, or $100 extra with a standard booking.”
- If a client wants several things, it offers the service that includes them, and the Standard-plus-extras total where that is cheaper.
- It quotes the incall or outcall price, and asks which the client wants if it doesn’t know yet.
- Not in any service, or flagged for that booking’s location: “Sorry, that’s not something I offer.”
- It never invents items or prices. The agreed service, extras and total are saved to the booking and shown on the booking card and in the conversation.

#### 4.4.3 Data for the build

| Record         | Fields                                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| List item      | Category, name, acronyms and client words, no-protection flag. Built in and managed by Bookaah.                                  |
| Own item       | User, name, client words, no-protection flag (set automatically when it matches a flagged item)                                  |
| Service        | Name, description for the AI, incall offered, outcall offered, copied from (optional)                                            |
| Service length | Service, minutes, incall price, outcall price                                                                                    |
| Service item   | Service, item (list or own), included or extra, extra price                                                                      |
| Who I see      | User, client type, on/off                                                                                                        |
| Fee            | Name, price, charged per booking, per 15 minutes or per distance band                                                            |
| Booking        | Client, start, end, service, length, incall or outcall, location and state, extras with prices, fees, total, status (section 10) |

Total = the length’s incall or outcall price + the price of each extra chosen from that service + fees. Items not in the service can’t be added, and flagged items can’t be added for bookings in a blocked state.

### 4.5 Clients

- Every number that has messaged, with its traffic-light colours (section 8) and location.
- **Filters:** Who (All, Seen by me, Regulars = booked with you 3+ times, Not seen yet), Where (locations from the calendar, e.g. Perth, Melbourne), and Colour (green, orange, red, grey). Filters combine, e.g. “Seen by me · Melbourne”.
- **Save as group:** keep a filter as a named group, e.g. “Perth regulars”, to reuse later.
- **Message these clients:** send a bulk message to everyone in the filtered list or saved group (section 9).
- Optional private contact name or nickname, never shared.
- Summary card: last seen, own ratings, network colour, number of messages, no-shows, address on file, opt-out status.
- Block number: AI and bulk messages ignore it entirely.

### 4.6 Settings

- Names (working name, assistant name), tone of voice, signature on/off.
- Primary mobile and notification choices.
- Call forwarding number (subject to supplier support, section 15).
- Message templates: not working, arrival reply, confirmation text and reminders, deposit request.
- AI stops once a booking is made (on/off). Reminders and the confirmation text still send.
- Emergency contact and I’m Safe on/off.
- Personal link, billing and auto top-up.

## 5. What the AI does

| Situation                               | AI behaviour                                                                                                                                    |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Booking request in working hours        | Checks calendar, services and buffers. Books the time, or offers the nearest available times.                                                   |
| Request outside set hours (future day)  | Replies “I’ll let you know shortly”, then alerts the user to approve or decline with one tap.                                                   |
| User is Off                             | Sends the not-working template plus when they are next working.                                                                                 |
| User is Working now                     | Takes bookings for later slots; does not interrupt the user.                                                                                    |
| Client asks where the user is           | Gives the area set for that working period (section 4.3), e.g. “I’m in the city at my apartment. Do you want to visit me here?”                 |
| Outcall booking                         | Asks for and saves the address against the booking and client number.                                                                           |
| Questions about services or prices      | Answers from the user’s services (section 4.4): included, extra with its price, or not offered. Never invents prices.                           |
| Wants more information                  | Sends the user’s personal link.                                                                                                                 |
| Client texts “I’m here”                 | Sends the arrival template within the booking window.                                                                                           |
| Red or orange client requests a booking | Holds the booking and asks the user (section 8.5).                                                                                              |
| Booking is made                         | Saves it as **Booked** in the calendar and texts the user. If “AI stops once a booking is made” is on, the AI then hands the conversation over. |
| Junk or spam                            | Recognises it and stops replying. The thread stays in Messages, marked Spam, so the user can check it.                                          |
| Anything unclear or unusual             | Replies “I’ll get back to you shortly” and alerts the user.                                                                                     |

### 5.1 Reply timing

- Each reply waits a random **15–60 seconds** so responses feel natural.
- If a client sends several texts in a row, the AI waits and answers them together in one reply.

### 5.2 Message length

- AI replies are kept under 160 characters wherever possible (one credit).
- Emojis are only used if the user’s tone of voice includes them, because one emoji cuts the limit to 70 characters per credit.
- If the signature is on, it is counted in the length.

### 5.3 A typical booking

This is the flow shown in the demo video (section 17). The price comes from the Services list.

| Time     | From   | Message or what happens                                                                                        |
| -------- | ------ | -------------------------------------------------------------------------------------------------------------- |
| 9:02 am  | Client | Hey, are you free today?                                                                                       |
|          | AI     | Hey Tom, yes I’m free from 12pm. What were you looking for?                                                    |
|          | Client | 1 hour. Where are you?                                                                                         |
|          | AI     | I’m in the city at my apartment. Do you want to visit me here?                                                 |
|          | Client | Yes, 12pm for an hour.                                                                                         |
|          | AI     | Ok, all locked in for 12pm for an hour.                                                                        |
|          | App    | **Booked:** “12–1 pm · Tom · Standard · 1 hr · Incall · $400” goes into the calendar and the user is notified. |
| 11:00 am | AI     | Hi Tom, just confirming 12pm today. Reply YES to confirm.                                                      |
|          | Client | Yes, see you at 12                                                                                             |
|          | App    | The booking changes to **Confirmed** in the calendar.                                                          |

## 6. How the AI presents itself

The AI writes as the user, using their working name and tone. The words “booking assistant” are never used unless asked.

| Client asks                                                 | AI reply                                                                                                            |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Anything normal                                             | Writes as the user (e.g. Sarah). No mention of an assistant.                                                        |
| “Is this an agency?” / “Am I talking to your booker?”       | “Yes, I’m Sarah’s booking assistant Jess” (in the user’s tone).                                                     |
| “Are you a bot?” / “Is this AI?” / “Is this a real person?” | “I’m Sarah’s AI assistant, I handle her bookings. Want me to get her to message you directly?” The user is alerted. |

> **Why the last row is fixed:** if a client sincerely asks whether they are talking to an AI, saying no would be misleading under Australian consumer law and breaches AI suppliers’ terms. Clients rarely ask; offering the user directly usually keeps the booking.

## 7. Text your AI from your own phone

Messages from the user’s registered primary mobile to their Bookaah number are treated as instructions, not client messages. They appear in the pinned Me conversation.

### Examples

- “Can you try move my 1pm to 3pm?” → AI asks the client if 3pm suits and reports back.
- “I’m working till 9 tonight” → updates today’s hours.
- “Block out Friday” → marks Friday off and tells new enquiries the next working day.
- “What have I got tomorrow?” → replies with the day’s bookings.
- “Send everyone: working in Northbridge today” → drafts a bulk message.

### Safeguards

- Only the registered primary mobile is accepted.
- The AI always repeats the action back and waits for **YES** before doing it.
- Bulk sends and cancelling more than one booking also need a 4-digit **PIN**, because a sender number can be faked.
- These texts use credits like any other message.

## 8. Traffic-light client history

A shared, colour-only history of every client number across the Bookaah network. No comments, no names, no counts.

### 8.1 Two signals, one colour

| Signal          | Source                                           | Measures                         |
| --------------- | ------------------------------------------------ | -------------------------------- |
| Attendance      | Automatic: bookings plus “showed / no-show” taps | Does this person turn up?        |
| Provider rating | Manual 🟢 🟠 🔴 tap after each booking           | Was this person OK to deal with? |

The colour shown is the **worse** of the two.

### 8.2 Colours

| Colour    | Rule                                                                 |
| --------- | -------------------------------------------------------------------- |
| 🟢 Green  | 80%+ of bookings attended and no red pattern.                        |
| 🟠 Orange | 50–79% attended, or mostly orange ratings.                           |
| 🔴 Red    | Under 50% attended, or rated red by 2+ different providers.          |
| ⚪ Grey   | Not enough history: fewer than 3 bookings from at least 2 providers. |

### 8.3 When the user taps

- **Arrived** button on each booking at any time.
- **Booking start + 15 min**, if not marked arrived: “Did they show? ✅ Yes / ❌ No-show.”
- **Booking end + 15 min:** “How was it? 🟢 🟠 🔴.” One tap. Can be changed within 24 hours.
- Prompts stay on the Home screen until answered and are also sent to the primary mobile.

### 8.4 What the user sees

- In lists: a single dot next to the number.
- On the client card, two badges: **Network** (combined colour from other providers) and **You** (the user’s own ratings as dots, visible only to them).
- Example: “Network 🟢 · You 🟢🟢🟢 (seen 3×) · Last seen 12 Jan · 212 messages · 0 no-shows · Address on file.”
- If never seen: “You: not seen yet.”

### 8.5 Orange and red clients

- The AI does not book them automatically. It replies “I’ll confirm shortly”.
- The user sees a pop-up: “This is a 🔴 red client. Accept, decline, or send your PayID deposit request?”
- Choosing deposit sends the user’s deposit template (PayID details and amount) by SMS. The booking stays pending until the user taps **Deposit received**.

### 8.6 Rules

- Ratings last **12 months**.
- Everyone sees network colours, whether or not they rate.
- Only a booking in the calendar can be rated, with one rating per booking.
- Unusual rating patterns (e.g. one user marking many numbers red) are flagged for review.
- The network is visible only to verified Bookaah users. Colours are never shown to anyone outside Bookaah.
- A client can ask Bookaah to review their record (privacy requirement, section 16).

## 9. Bulk messages and opt-out

- **Send to all clients, or a group:** start from Home (Message clients) or the Clients screen, and pick everyone or a filtered group, e.g. Seen by me · Perth, or a saved group.
- Opted-out and blocked numbers are always left out. **Leave out red clients** is a switch, on by default.
- Quick templates to start from, e.g. Working today, Touring, Last-minute spot.
- Limited to **one 160-character message**, including the compulsory sign-off.
- Sign-off is added automatically, e.g. “Sarah. Reply STOP to opt out” (about 30 characters), leaving about 130 for the user’s text.
- A live counter shows remaining characters and warns if an emoji has cut the limit.
- Before sending, the screen shows the number of clients and credits used, e.g. “Send to 24 clients · uses 24 credits”, plus a preview of exactly what clients will get.

### Opt-out

- Replying STOP (or similar) marks the number opted out within the client record.
- Opted-out numbers never receive bulk messages. Booking replies and reminders still work.
- **Opting back in (recommended change from the original brief):** if an opted-out client messages again, the AI handles the booking normally and asks once, “Want my updates again? Reply YES.” Only YES opts them back in. A booking enquiry on its own is not consent to promotional messages under the Spam Act.

## 10. Bookings, reminders and arrival

Every booking has a status, shown in the calendar, on Home and in the conversation.

| Status        | When                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| **Booked**    | The AI (or the user) has locked in a time, e.g. “Ok, all locked in for 12pm for an hour.” The booking goes into the calendar straight away. |
| **Confirmed** | The client has replied YES (or similar) to the confirmation text.                                                                           |

- **1 hour before:** the AI texts the client to confirm, e.g. “Hi Tom, just confirming 12pm today. Reply YES to confirm.” When they reply, the booking changes to Confirmed and the user is notified.
- **30 minutes before:** second reminder if not confirmed.
- **Still not confirmed:** user is alerted to keep or cancel (no automatic cancellation).
- Bookings made less than an hour ahead skip the reminders that have already passed.
- **Arrival:** when the client texts “I’m here” (or similar), the AI sends the user’s arrival template, e.g. “Walk down the driveway, door on the left.”
- **Quick buttons:** Running 10 min late, Ready, Cancel, No-show.
- Reminders and confirmation texts for bookings already in the calendar still send even when credits have run out (deducted from the next top-up).

## 11. I’m Safe (outcalls)

- Settings: emergency contact name and mobile, with an on/off switch.
- **At the outcall:** when the booking starts, the user is prompted to tap **I’m Safe** once they’re settled.
- If it isn’t tapped within 10 minutes, Bookaah texts the emergency contact with the booking time, address and client number.
- **Panic button** on every active outcall sends the same text immediately.
- During setup, the emergency contact receives a one-time text explaining what these alerts mean.
- In-app note: this does not replace calling 000.

## 12. Pricing and credits

| Item             | Price | Includes                                                      |
| ---------------- | ----- | ------------------------------------------------------------- |
| At sign-up       | $129  | The dedicated number and 250 credits, shown as valued at $249 (owner's decision, 14 Dec 2026) |
| Top-up, any time | $200  | 1,000 credits (20c a message)                                 |
| Top-up, any time | $100  | 400 credits (25c a message)                                   |
| Top-up, any time | $30   | 100 credits (30c a message)                                   |

Owner's decision, 13 Dec 2026: credits never expire (until then they lasted 7 days, at 10c and then
20c a message; earlier buyers keep what they bought). A number with no top-up and no texts for 90
days may be released, after a text at least 14 days before; credits stay on the account. An invited
friend who pays the sign-up earns the person who invited her 250 free credits.

All prices are in AUD and include GST.

### What uses credits

- 1 credit = one outgoing message of up to 160 characters. 161–320 characters = 2 credits. With an emoji, the limit drops to 70 characters per credit.
- AI replies, the user’s own messages, bulk messages and reminders.
- System texts to the user’s primary mobile (booking alerts, credit warnings, I’m Safe prompts).
- Incoming messages are free to the user.

### Warnings

- In the app and by SMS to the primary mobile at **100 credits left** and when they run out.
- Optional **auto top-up** of the pack she chooses, at 100 credits.

### When credits run out

- Incoming messages are still received and shown in the app.
- The AI and outgoing messages stop, except reminders and confirmation texts for bookings already in the calendar.
- Those reminders still send, and their credits are deducted from the next top-up (the balance can go below zero).
- The user is prompted to top up.

> **Consumer law:** the deduction of zero-balance reminders from the next top-up must be stated clearly at sign-up and on every payment screen.

## 13. Voice-to-text

- Microphone button in every message box: tap, speak, and the text appears ready to edit before sending.
- Recorded audio is transcribed on Bookaah’s servers so it works the same on iPhone and Android (built-in browser dictation varies between phones).
- Optional **Tidy** button: the AI cleans up the transcript in the user’s tone and keeps it under 160 characters.
- Audio is deleted once transcribed.

## 14. Notifications to the user

Each can be switched on or off. Sent in the app, and as a push notification when the user has turned notifications on for their phone; otherwise by SMS to the primary mobile (owner's decision, 11 December 2026).

- A new text from a client also notifies, by push only: incoming messages stay free.
- On a locked phone a notification shows just "New text" unless the user chooses to show who it's from, or who it's from and the message.
- The app icon shows a red number: unread client texts plus booking requests waiting for approval.

- New booking request needing approval.
- New booking made (“New booking 12pm today with Tom, check your calendar”).
- Client confirmed their booking.
- Booking cancelled or not confirmed.
- Rate and attendance prompts.
- Credit warnings.
- I’m Safe prompts.
- Client asked whether they are talking to an AI.

## 15. Technology and suppliers

| Layer                 | Approach                                                                                            | Status                                                                                                       |
| --------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| App                   | Mobile web app (PWA), installable to home screen, push notifications                                | Decided                                                                                                      |
| Numbers and SMS       | Australian wholesaler with dedicated 04 numbers via API, two-way webhooks, MMS disabled             | Enquiries to send: MTMO, Mobile Message, Kudosity, Texto, Cellcast, ClickSend, SMSGlobal, Twilio (benchmark) |
| Call forwarding       | Forward calls to the user’s chosen number; fallback auto-text “I don’t take calls, please text”     | Depends on supplier                                                                                          |
| AI                    | Grok (xAI) through its API, called only from server code; the model is a setting (default grok-4.7) | Decided (owner, 12 Dec 2026)                                                                                 |
| Voice-to-text         | Server-side transcription                                                                           | To choose                                                                                                    |
| Subscription payments | High-risk merchant account                                                                          | Later                                                                                                        |
| Client deposits       | User’s own PayID via template; Bookaah never holds client money                                     | Decided                                                                                                      |
| Hosting and data      | Australian region, encrypted at rest                                                                | Decided                                                                                                      |

## 16. Legal and compliance checklist

- **Sex work laws:** legal advice on whether the platform could be caught by facilitation-type offences in WA and SA; restrict availability by state if needed.
- **Privacy Act:** the traffic-light network shares personal information between users, so the small-business exemption is unlikely to apply. Client records, including location tags and notes, are personal information too. Needs a privacy policy, a collection notice to clients (e.g. a link in the first reply), and a review and correction process.
- **Defamation:** colours only, no comments. Lawyer to approve the wording shown (e.g. “attendance history”).
- **Spam Act:** sender identification and STOP on every bulk message; opt-outs honoured promptly; re-opt-in only on YES.
- **Consumer law:** credit expiry clearly disclosed; AI never denies being an AI when sincerely asked.
- **Supplier terms:** written confirmation from SMS, AI and payment suppliers that this use is accepted.
- **Services without protection:** confirm which states make them an offence (the ACT does), so the app can switch them off for bookings there (section 4.4).
- **Company structure:** a separate company for Bookaah, with its own bank and supplier accounts.

## 17. Marketing website and demo video

- The marketing website is built in Lovable from the Bookaah website design.
- The hero (“Ditch the second phone.”) has Get your number, See how it works and a **Give me a sneak peek** button.
- **Give me a sneak peek** opens a video player over the page, with a close button. Clicking outside the player also closes it.
- The player shows the 44-second demo video: Tom texts at 9:02 am, Bookaah books him for 12 pm, the booking goes into the calendar as Booked, the confirmation text goes out at 11:00 am and the booking shows as Confirmed (section 5.3).
- The video is exported from the animation as an MP4, uploaded with the website, and can be sent to people directly.
- All prices on the website are in AUD and include GST.

## 18. Next steps

1. Send SMS supplier enquiries and compare quotes and terms.
1. Confirm AI approach (self-hosted vs approved provider).
1. Book one session with a privacy and defamation lawyer, including WA/SA sex work law.
1. Register the company, business name, domain and trademark for Bookaah.
1. Test the clickable app designs with 5–10 providers.
1. Build version 1: sections 3–14.
1. Build the marketing website from the website design (in Lovable), with the sneak peek video (section 17).
