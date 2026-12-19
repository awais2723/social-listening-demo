/**
 * Generates the static demo dataset in src/data/.
 * Run with: npm run generate   (optionally: npm run generate -- --seed 42)
 *
 * Everything is fictional: handles are random (user_8f3a), communities are invented,
 * and no real platform is contacted.
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Item, Job, JobRun, Platform, Region, Sentiment, Source, Topic, TrendTerm, TermType } from '../src/types'
import { matchesTerm } from '../src/lib/match'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data')
const seedArg = process.argv.indexOf('--seed')
let seed = seedArg > -1 ? Number(process.argv[seedArg + 1]) : 20261219

// ---------- seeded random helpers ----------
function rand() {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]
const between = (a: number, b: number) => a + rand() * (b - a)
const int = (a: number, b: number) => Math.floor(between(a, b + 1))
function poisson(lambda: number) {
  const L = Math.exp(-lambda)
  let k = 0
  let p = 1
  do {
    k++
    p *= rand()
  } while (p > L)
  return k - 1
}
function lognormal(median: number, sigma: number) {
  const u = 1 - rand()
  const v = rand()
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
  return Math.max(0, Math.round(median * Math.exp(sigma * z)))
}
const hex = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 16).toString(16)).join('')
const handle = () => `user_${hex(4)}`
function sample<T>(arr: readonly T[], n: number): T[] {
  const copy = [...arr]
  const out: T[] = []
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0])
  return out
}

// ---------- content ----------
type S = Sentiment
interface Tpl {
  t?: string
  x: string
  s: S
}
interface Theme {
  key: string
  topic: Topic
  weight: number
  /** emerging themes are near-silent until `startDaysAgo`, then ramp up */
  emerging?: { startDaysAgo: number }
  keywords: string[]
  hashtags: string[]
  subreddits: { name: string; region?: Region }[]
  reddit: Tpl[]
  tiktok: Tpl[]
  comments: Tpl[]
}

const US_CITIES = ['Austin', 'Columbus', 'Phoenix', 'Denver', 'Charlotte', 'Seattle', 'Atlanta', 'Chicago', 'Tampa', 'Portland']
const CA_CITIES = ['Toronto', 'Calgary', 'Vancouver', 'Ottawa', 'Halifax', 'Montreal', 'Winnipeg', 'Edmonton']

const THEMES: Theme[] = [
  {
    key: 'grocery',
    topic: 'Consumer behavior',
    weight: 1.25,
    keywords: ['grocery prices', 'shrinkflation'],
    hashtags: ['groceryprices', 'groceryhaul', 'shrinkflation'],
    subreddits: [{ name: 'r/GroceryWatchUS', region: 'US' }, { name: 'r/FrugalNorth', region: 'CA' }, { name: 'r/BudgetMealsUSA', region: 'US' }],
    reddit: [
      { t: 'Grocery prices in {city} are getting ridiculous', x: 'Same cart as last December was ${amt}. Today it was ${amt2}. Nothing fancy, just eggs, bread, chicken and produce. Anyone else tracking grocery prices week to week?', s: 'negative' },
      { t: 'Shrinkflation spotted: cereal box lost 2oz, price went up', x: 'Compared the old box I had in the pantry with the new one. Same price tag on the shelf, less cereal. Shrinkflation is basically everywhere now.', s: 'negative' },
      { t: 'I switched to store brands for a month — here is what I saved', x: 'Tracked every receipt. Saved about {pct}% overall. Grocery prices are still high but store brands for staples made a real difference. Coffee was the only thing I went back on.', s: 'positive' },
      { t: 'Weekly grocery prices megathread — post your receipts', x: 'Share what you paid this week and where (city only). Trying to build a picture of grocery prices across the US and Canada.', s: 'neutral' },
      { t: 'Is it just me or did butter double this year?', x: 'Butter, olive oil and coffee seem to be the worst. Produce has actually been okay in {city}. Curious what others are seeing with grocery prices.', s: 'negative' },
      { t: 'Meal prepping for 4 on $90/week, full list inside', x: 'Rice, beans, frozen veg, whole chickens, oats, bananas. It is boring but it works. Happy to share the spreadsheet.', s: 'positive' },
    ],
    tiktok: [
      { x: 'POV: you go in for milk and leave with a $70 receipt 😭 grocery prices are not real', s: 'negative' },
      { x: '$100 grocery haul for a family of 4 — what it actually gets you in {city}', s: 'neutral' },
      { x: 'Shrinkflation check: comparing 5 snacks from 2023 vs now. The chips one is criminal', s: 'negative' },
      { x: 'Budget grocery haul that still feels like a treat ✨ under $60', s: 'positive' },
      { x: 'Things I stopped buying because grocery prices got out of hand', s: 'negative' },
    ],
    comments: [
      { x: 'Eggs alone went up like 40% where I live.', s: 'negative' },
      { x: 'Store brand is the way. Most of it is made in the same factories anyway.', s: 'positive' },
      { x: 'Canada here — produce is somehow even worse.', s: 'negative' },
      { x: 'Do you have a breakdown by category? Would love to compare.', s: 'neutral' },
      { x: 'The shrinkflation on yogurt is wild, the cups look tiny now.', s: 'negative' },
      { x: 'Costco runs every 3 weeks saved us a lot honestly.', s: 'positive' },
      { x: 'Prices in {city} are about the same, maybe a bit higher.', s: 'neutral' },
      { x: 'I started price matching with apps and it helps a bit.', s: 'positive' },
    ],
  },
  {
    key: 'aitools',
    topic: 'Technology',
    weight: 1.0,
    keywords: ['ai tools', 'automation'],
    hashtags: ['aitools', 'techtok', 'worktok'],
    subreddits: [{ name: 'r/TechAtWorkHQ' }, { name: 'r/WorkplaceAI' }, { name: 'r/OfficeLifeCA', region: 'CA' }],
    reddit: [
      { t: 'My manager wants us to use AI tools for every email now', x: 'Not against it, but some replies now read like a press release. Anyone found a balance with AI tools at work that does not annoy clients?', s: 'neutral' },
      { t: 'AI tools saved me ~5 hours a week on reporting', x: 'Mostly summarizing tickets and drafting the weekly update. I still check everything, but the first draft is basically free now.', s: 'positive' },
      { t: 'Company banned AI tools after a data leak scare', x: 'Someone pasted a client contract into a chatbot. Now nothing is allowed, not even approved ones. Feels like an overcorrection.', s: 'negative' },
      { t: 'What AI tools does your team actually use daily?', x: 'Trying to put together a shortlist for a 30-person team. Meeting notes, docs, and spreadsheet automation are the priorities.', s: 'neutral' },
      { t: 'Worried automation is coming for my role (junior analyst)', x: 'Half the work I did in my first year is now done by automation. Is anyone else rethinking their career path?', s: 'negative' },
    ],
    tiktok: [
      { x: '3 AI tools that make me look way more organized at work than I am 🤫', s: 'positive' },
      { x: 'Corporate girlie explains how she automated her Monday report', s: 'positive' },
      { x: 'When your boss finds out the AI tools did half your deck', s: 'neutral' },
      { x: 'Unpopular opinion: AI tools are making meetings longer, not shorter', s: 'negative' },
      { x: 'Day in my life as a data analyst using automation for everything', s: 'neutral' },
    ],
    comments: [
      { x: 'The meeting summary ones are genuinely useful.', s: 'positive' },
      { x: 'Our legal team has to approve every new tool, takes months.', s: 'neutral' },
      { x: 'I can always tell when an email was written by AI lol', s: 'negative' },
      { x: 'Which one did you use for the spreadsheets?', s: 'neutral' },
      { x: 'Automation freed me up to do the parts of the job I actually like.', s: 'positive' },
      { x: 'Entry-level roles are going to look very different in 5 years.', s: 'negative' },
      { x: 'Same experience here, huge time saver for documentation.', s: 'positive' },
    ],
  },
  {
    key: 'aiagents',
    topic: 'Technology',
    weight: 0.9,
    emerging: { startDaysAgo: 5 },
    keywords: ['ai agent'],
    hashtags: ['aiagents', 'agentic'],
    subreddits: [{ name: 'r/TechAtWorkHQ' }, { name: 'r/WorkplaceAI' }, { name: 'r/FutureOfWorkNA' }],
    reddit: [
      { t: 'Our company just rolled out an AI agent that books travel and files expenses', x: 'It handles the whole flow end to end. Honestly impressive, but now nobody knows who to call when it books the wrong hotel.', s: 'neutral' },
      { t: 'Tried an AI agent for my side business inbox — 2 week update', x: 'It drafts replies, tags orders, and follows up on late invoices. Cut my admin time in half. Still reviewing anything that involves refunds.', s: 'positive' },
      { t: 'Is everyone suddenly talking about "agentic" workflows or is it just my feed?', x: 'Every vendor demo this week had an AI agent in it. Is this real or just the new buzzword?', s: 'neutral' },
      { t: 'An AI agent deleted half our shared drive. AMA', x: 'It was supposed to tidy up old folders. It did. Very thoroughly. Backups saved us but this was a rough week.', s: 'negative' },
      { t: 'Small business owners: what are you letting an AI agent do?', x: 'Thinking about customer support and scheduling first. Not ready to give it access to payments.', s: 'neutral' },
    ],
    tiktok: [
      { x: 'I let an AI agent run my life for 48 hours. It ordered groceries, rescheduled my dentist and emailed my landlord 😳', s: 'positive' },
      { x: 'Explaining AI agents to my mom in 60 seconds', s: 'neutral' },
      { x: 'The AI agent at work keeps scheduling meetings at 7am. Help.', s: 'negative' },
      { x: 'Agentic AI is the new buzzword and here is what it actually means', s: 'neutral' },
      { x: 'Built an AI agent that applies to jobs for me. Week 1 results:', s: 'positive' },
    ],
    comments: [
      { x: 'This is the first AI thing that actually feels useful day to day.', s: 'positive' },
      { x: 'Giving an AI agent access to your email is a hard no for me.', s: 'negative' },
      { x: 'Which agent is this? Need it for invoices.', s: 'neutral' },
      { x: 'My whole LinkedIn feed is agentic this, agentic that.', s: 'neutral' },
      { x: 'Who is liable when the agent makes a mistake though?', s: 'negative' },
      { x: 'Tried it this week, it booked my flights perfectly. Kind of scary.', s: 'positive' },
      { x: 'The job application one is going to break hiring completely.', s: 'negative' },
    ],
  },
  {
    key: 'dating',
    topic: 'Relationships',
    weight: 1.0,
    keywords: ['dating apps', 'swipe fatigue'],
    hashtags: ['datingapps', 'datingtok', 'swipefatigue'],
    subreddits: [{ name: 'r/DatingAfter25' }, { name: 'r/ModernDatingTalk' }, { name: 'r/SinglesTO', region: 'CA' }],
    reddit: [
      { t: 'Deleted all dating apps for 3 months. Here is what happened', x: 'Less anxiety, more time, and I actually met someone through a friend. Swipe fatigue is real and I did not realize how drained I was.', s: 'positive' },
      { t: 'Is anyone actually meeting people on dating apps anymore?', x: 'Matches go nowhere, conversations die after two messages. I am 29 in {city} and starting to think the apps are broken.', s: 'negative' },
      { t: 'Paid dating app tiers feel like a scam now', x: 'They keep adding new subscription levels and the free version is basically unusable. Swipe fatigue plus paywalls.', s: 'negative' },
      { t: 'Where did you meet your partner? (2026 edition)', x: 'Curious how people are meeting now that everyone seems burned out on dating apps.', s: 'neutral' },
      { t: 'Small win: first date in months that did not feel like an interview', x: 'We talked for three hours. Matched on one of the dating apps, but we moved to an actual call fast which I think helped.', s: 'positive' },
    ],
    tiktok: [
      { x: 'Swipe fatigue is real. Rating my last 5 dating app conversations 🫠', s: 'negative' },
      { x: 'Dating apps in {city} be like…', s: 'negative' },
      { x: 'How I met my boyfriend without dating apps (it was a pottery class)', s: 'positive' },
      { x: 'Things men put in dating app bios that tell you everything', s: 'neutral' },
      { x: 'I deleted the dating apps and here is my 30 day update', s: 'positive' },
    ],
    comments: [
      { x: 'Same. The apps feel like a second job.', s: 'negative' },
      { x: 'Met my wife on one in 2019, it was a different world back then.', s: 'neutral' },
      { x: 'Hobbies and friends of friends are the way now honestly.', s: 'positive' },
      { x: 'The paywall thing is so frustrating.', s: 'negative' },
      { x: 'Congrats!! This gives me hope.', s: 'positive' },
      { x: 'Swipe fatigue hit me hard this year.', s: 'negative' },
      { x: 'Depends a lot on the city I think.', s: 'neutral' },
    ],
  },
  {
    key: 'runclub',
    topic: 'Relationships',
    weight: 0.85,
    emerging: { startDaysAgo: 4 },
    keywords: ['run club'],
    hashtags: ['runclubdating', 'runclub'],
    subreddits: [{ name: 'r/ModernDatingTalk' }, { name: 'r/RunningNorthAmerica' }, { name: 'r/SinglesTO', region: 'CA' }],
    reddit: [
      { t: 'Run club is the new dating app and I have the receipts', x: 'Joined a run club in {city} in November. Three of the regulars are now couples. Nobody calls it a dating thing but everyone knows.', s: 'positive' },
      { t: 'My run club got overrun by people who do not want to run', x: 'Turnout went from 20 to 140 in a month after a viral video. Half of them leave at the coffee shop before the run starts.', s: 'negative' },
      { t: 'Is it weird to join a run club just to meet people?', x: 'I can do a slow 5k. Not trying to be creepy, just tired of the apps.', s: 'neutral' },
      { t: 'Run club etiquette thread now that everyone is joining', x: 'Please do not block the whole sidewalk, please do not hit on people mid-interval. Thank you.', s: 'neutral' },
    ],
    tiktok: [
      { x: 'Run club is the new dating app and I have proof 🏃‍♀️💘', s: 'positive' },
      { x: 'POV: you joined run club for the vibes and now you are training for a half marathon', s: 'positive' },
      { x: 'Run club in {city} on a Thursday night is a whole social event', s: 'positive' },
      { x: 'Real runners watching run club turn into a singles mixer 😐', s: 'negative' },
      { x: 'What to wear to your first run club (asking for me)', s: 'neutral' },
    ],
    comments: [
      { x: 'My run club literally added a "social mile" because of this lol', s: 'neutral' },
      { x: 'Met my girlfriend at run club, can confirm.', s: 'positive' },
      { x: 'It was nice when it was 15 people who actually ran.', s: 'negative' },
      { x: 'Any beginner-friendly run clubs in {city}?', s: 'neutral' },
      { x: 'Better than swiping, at least you get exercise.', s: 'positive' },
      { x: 'This trend is going to kill the good run clubs.', s: 'negative' },
      { x: 'Signed up for one this week because of this video.', s: 'positive' },
    ],
  },
  {
    key: 'genzbudget',
    topic: 'Consumer behavior',
    weight: 1.0,
    keywords: ['budget', 'cash stuffing'],
    hashtags: ['budgettok', 'cashstuffing', 'genzfinance'],
    subreddits: [{ name: 'r/GenZMoneyTalk' }, { name: 'r/FirstJobFinance' }, { name: 'r/FrugalNorth', region: 'CA' }],
    reddit: [
      { t: '23, first real job, this is my monthly budget. Roast me', x: 'Take home is ${amt}. Rent is 41% of it. I put 10% in savings and the rest disappears. What am I missing?', s: 'neutral' },
      { t: 'Cash stuffing actually fixed my spending', x: 'Physical envelopes felt silly at first, but seeing cash run out works on my brain in a way an app never did.', s: 'positive' },
      { t: 'Gen Z is not bad with money, everything is just expensive', x: 'Tired of people saying we spend everything on coffee. My budget has no room for anything after rent and student loans.', s: 'negative' },
      { t: 'Best budget app for someone who hates spreadsheets?', x: 'I tried three and gave up on all of them in a week. Looking for something simple.', s: 'neutral' },
      { t: 'Hit my first $5k emergency fund!', x: 'Took 14 months of a very boring budget but I did it. Mostly cooking at home and selling stuff I did not use.', s: 'positive' },
    ],
    tiktok: [
      { x: 'Cash stuffing my paycheck 💸 $1,240 this week', s: 'positive' },
      { x: 'Gen Z budget breakdown: 24, living in {city}, making $52k', s: 'neutral' },
      { x: 'Things that wrecked my budget this month (be honest with yourself)', s: 'negative' },
      { x: 'Low-spend weekend ideas that do not feel like punishment', s: 'positive' },
      { x: 'My parents vs me trying to budget in 2026', s: 'negative' },
    ],
    comments: [
      { x: 'Rent is the whole problem, everything else is noise.', s: 'negative' },
      { x: 'Cash stuffing changed my life too, not even joking.', s: 'positive' },
      { x: 'Have you tried the 50/30/20 split?', s: 'neutral' },
      { x: 'Congrats on the emergency fund, that is huge!', s: 'positive' },
      { x: 'Student loans are eating 20% of my budget.', s: 'negative' },
      { x: 'What do you do with the leftover cash at the end of the month?', s: 'neutral' },
    ],
  },
  {
    key: 'nobuy',
    topic: 'Consumer behavior',
    weight: 0.95,
    emerging: { startDaysAgo: 5 },
    keywords: ['no-buy'],
    hashtags: ['nobuy2027', 'underconsumptioncore'],
    subreddits: [{ name: 'r/GenZMoneyTalk' }, { name: 'r/NoBuyChallengeNA' }, { name: 'r/FrugalNorth', region: 'CA' }],
    reddit: [
      { t: 'Starting a no-buy year in January. Here are my rules', x: 'No clothes, no makeup unless I run out, no takeout more than twice a month. Allowed: groceries, experiences with friends, books from the library.', s: 'positive' },
      { t: 'Why is everyone on my feed suddenly doing a no-buy 2027?', x: 'Feels like it went from niche to mainstream in like a week. Anyone know where it started?', s: 'neutral' },
      { t: 'Tried a no-buy last year and failed by March. Tips?', x: 'I made the rules too strict. This time I want a version I can actually stick to.', s: 'neutral' },
      { t: 'Underconsumption is just being broke with better branding', x: 'Not trying to be negative, but a lot of us were already doing this out of necessity.', s: 'negative' },
    ],
    tiktok: [
      { x: 'My no-buy 2027 rules 📝 what is allowed vs not allowed', s: 'positive' },
      { x: 'Underconsumption core: using up every product before buying a new one', s: 'positive' },
      { x: 'Decluttering before my no-buy year starts. This is embarrassing', s: 'neutral' },
      { x: 'Brands are already trying to sell me no-buy planners 💀', s: 'negative' },
      { x: 'No-buy year check-in: what I am doing differently this time', s: 'positive' },
    ],
    comments: [
      { x: 'Doing this with my partner, we are both terrible with impulse buys.', s: 'positive' },
      { x: 'Selling a no-buy planner is peak irony.', s: 'negative' },
      { x: 'What about gifts? Are those allowed?', s: 'neutral' },
      { x: 'I did one in 2025 and saved almost $6k.', s: 'positive' },
      { x: 'Underconsumption core is literally how my grandma lived.', s: 'neutral' },
      { x: 'This trend makes me feel better about my empty cart lol', s: 'positive' },
      { x: 'Give it two weeks and everyone will be back to hauls.', s: 'negative' },
    ],
  },
  {
    key: 'rto',
    topic: 'Social issues',
    weight: 1.05,
    keywords: ['return to office', 'commute'],
    hashtags: ['rto', 'corporatetok', 'wfh'],
    subreddits: [{ name: 'r/OfficeReturnTalk' }, { name: 'r/RemoteWorkersCA', region: 'CA' }, { name: 'r/WorkLifeTalk' }],
    reddit: [
      { t: 'Company announced 5 days return to office starting February', x: 'No raise, no parking, and half my team is in other time zones so I will be on video calls from a cubicle. Already updating my resume.', s: 'negative' },
      { t: 'Unpopular opinion: I actually like being back in the office', x: 'My commute is 15 minutes and I missed the people. I get that it is different for everyone.', s: 'positive' },
      { t: 'Return to office math: what my commute actually costs me', x: 'Gas, parking, lunches and an extra 9 hours a week. Roughly ${amt} a month to sit on the same video calls.', s: 'negative' },
      { t: 'How are hybrid schedules working at your company?', x: 'We are 3 days in office. Fridays are a ghost town. Curious what is working elsewhere.', s: 'neutral' },
      { t: 'Got approved to stay remote after pushing back on return to office', x: 'Showed my output numbers and a cost comparison. Worth trying if you have the data.', s: 'positive' },
    ],
    tiktok: [
      { x: 'First week of return to office and I already miss my couch 😩', s: 'negative' },
      { x: 'RTO outfit check for a 1hr commute', s: 'neutral' },
      { x: 'Things nobody tells you about going back to the office', s: 'neutral' },
      { x: 'Corporate girlies RTO survival kit 🎒', s: 'positive' },
      { x: 'My commute in {city} vs my old walk to the kitchen', s: 'negative' },
    ],
    comments: [
      { x: 'Badge tracking is the most insulting part.', s: 'negative' },
      { x: 'Honestly I like the separation of home and work.', s: 'positive' },
      { x: 'They want people to quit so they do not have to do layoffs.', s: 'negative' },
      { x: 'Hybrid is the sweet spot for me.', s: 'neutral' },
      { x: 'My commute is 90 minutes each way, it is brutal.', s: 'negative' },
      { x: 'Our office added free lunch Tuesdays and it helps a bit.', s: 'positive' },
    ],
  },
  {
    key: 'rent',
    topic: 'Social issues',
    weight: 0.9,
    keywords: ['rent', 'housing'],
    hashtags: ['renttok', 'housingcrisis'],
    subreddits: [{ name: 'r/RentersUnitedUS', region: 'US' }, { name: 'r/TorontoRenters', region: 'CA' }, { name: 'r/VancouverHousingTalk', region: 'CA' }],
    reddit: [
      { t: 'Rent went up 14% at renewal. Is that even legal here?', x: 'Lived here 3 years, always paid on time. Landlord says it is market rate. {city} renters, what are you seeing?', s: 'negative' },
      { t: 'Finally found a rent-controlled place after 5 months', x: 'Persistence paid off. Checked listings twice a day and had all documents ready to send immediately.', s: 'positive' },
      { t: 'Housing in {city}: what does $2,000 get you now?', x: 'Trying to decide whether to move further out. Would love real numbers, not listings.', s: 'neutral' },
      { t: 'Living with roommates at 34 because of rent', x: 'It is fine, honestly. But it is not what I pictured.', s: 'negative' },
    ],
    tiktok: [
      { x: 'Touring a $2,400 apartment in {city} 🏙️ is it worth it?', s: 'neutral' },
      { x: 'Rent is due and so is my emotional breakdown', s: 'negative' },
      { x: 'How we found a cheap 2 bedroom in this housing market', s: 'positive' },
      { x: 'Housing crisis explained in 60 seconds', s: 'neutral' },
    ],
    comments: [
      { x: 'Same increase here, landlords coordinate prices now.', s: 'negative' },
      { x: 'Congrats, that is like winning the lottery right now.', s: 'positive' },
      { x: 'What neighborhood is this?', s: 'neutral' },
      { x: 'Rent is more than half my paycheck.', s: 'negative' },
      { x: 'Moving 40 minutes out saved us $700 a month.', s: 'positive' },
    ],
  },
  {
    key: 'popculture',
    topic: 'Pop culture',
    weight: 1.05,
    keywords: ['finale', 'holiday movie'],
    hashtags: ['popculturetea', 'holidaymovies', 'awardseason'],
    subreddits: [{ name: 'r/PopCultureLounge' }, { name: 'r/StreamingNowNA' }, { name: 'r/CanCon', region: 'CA' }],
    reddit: [
      { t: 'That finale was the most divisive ending of the year', x: 'Half my group chat loved it, the other half wants their 40 hours back. Where do you land?', s: 'neutral' },
      { t: 'Ranking every streaming holiday movie this season (worst to best)', x: 'There were 23 of them. I watched all of them. Please send help. Top 3 were genuinely good though.', s: 'positive' },
      { t: 'Award season predictions thread', x: 'Early picks for best picture and best actress. Some of these surprise nominations are wild.', s: 'neutral' },
      { t: 'Why do streaming shows keep getting cancelled after one season?', x: 'Third show this year that ended on a cliffhanger. Hard to get invested anymore.', s: 'negative' },
    ],
    tiktok: [
      { x: 'Reacting to the finale with zero context 😭', s: 'neutral' },
      { x: 'Every holiday movie plot in 30 seconds 🎄', s: 'positive' },
      { x: 'Award season red carpet looks ranked', s: 'positive' },
      { x: 'The finale ruined the whole show for me and here is why', s: 'negative' },
      { x: 'Holiday movie bingo card for this weekend', s: 'positive' },
    ],
    comments: [
      { x: 'The finale was perfect and I will not be taking questions.', s: 'positive' },
      { x: 'They rushed the last two episodes, it was obvious.', s: 'negative' },
      { x: 'The small town bakery one is my comfort movie now.', s: 'positive' },
      { x: 'Need a list of the good ones, I do not have time for all 23.', s: 'neutral' },
      { x: 'Cancel culture for shows is real, nothing gets a second season.', s: 'negative' },
      { x: 'Lol the bingo card is so accurate.', s: 'positive' },
    ],
  },
  {
    key: 'dupes',
    topic: 'Lifestyle',
    weight: 0.9,
    keywords: ['dupe', 'viral'],
    hashtags: ['tiktokmademebuyit', 'dupes', 'founditonline'],
    subreddits: [{ name: 'r/ViralProductsTalk' }, { name: 'r/SkincareDupesNA' }, { name: 'r/FrugalNorth', region: 'CA' }],
    reddit: [
      { t: 'Viral heated lash curler: worth it or gimmick?', x: 'Saw it everywhere for a month. Bought one. It works okay but the battery life is bad.', s: 'neutral' },
      { t: 'The $14 dupe is better than the $70 original, fight me', x: 'Did a side by side for 3 weeks. Same texture, honestly lasts longer.', s: 'positive' },
      { t: 'Viral products I regret buying this year', x: 'Mini waffle maker, the cloud slides, and a 40oz tumbler I never use. Learn from me.', s: 'negative' },
    ],
    tiktok: [
      { x: 'Found the dupe everyone is looking for 👀 $12 vs $58', s: 'positive' },
      { x: 'Viral products I bought so you do not have to', s: 'negative' },
      { x: 'TikTok made me buy it: winter edition ❄️', s: 'positive' },
      { x: 'Testing the viral hair tool on my 4C hair', s: 'neutral' },
    ],
    comments: [
      { x: 'Link?? Need this dupe immediately.', s: 'neutral' },
      { x: 'Bought it, returned it two days later.', s: 'negative' },
      { x: 'The dupe is honestly the same formula.', s: 'positive' },
      { x: 'Every viral product is the same thing with a new label.', s: 'negative' },
      { x: 'This actually looks good, adding to cart.', s: 'positive' },
    ],
  },
  {
    key: 'protein',
    topic: 'Lifestyle',
    weight: 1.25,
    emerging: { startDaysAgo: 3 },
    keywords: ['protein coffee'],
    hashtags: ['proteincoffee', 'proteinmaxxing'],
    subreddits: [{ name: 'r/FitnessFoodNA' }, { name: 'r/HealthyHabitsDaily' }, { name: 'r/CoffeeNerdsCA', region: 'CA' }],
    reddit: [
      { t: 'Protein coffee is everywhere suddenly. Is it actually good?', x: 'Cafes in {city} are adding it to menus. Tried one, tasted like a melted milkshake. Not bad, not great.', s: 'neutral' },
      { t: 'Protein coffee recipe that does not taste chalky', x: 'Cold brew, unflavored whey blended separately with a splash of milk, then combine. Game changer.', s: 'positive' },
      { t: 'The protein-in-everything trend has gone too far', x: 'Protein chips, protein water, now protein coffee and protein popcorn. It is mostly marketing.', s: 'negative' },
      { t: 'Does protein coffee actually help with hitting macros?', x: 'Trying to get to 130g a day. Curious if people find this helps or if it is just expensive.', s: 'neutral' },
    ],
    tiktok: [
      { x: 'Making protein coffee at home for 1/3 of the cafe price ☕💪', s: 'positive' },
      { x: 'Ranking every protein coffee in {city}', s: 'neutral' },
      { x: 'Proteinmaxxing: what I eat in a day to hit 150g', s: 'positive' },
      { x: 'Protein coffee is just a latte with a gym membership 🙄', s: 'negative' },
      { x: 'Trying the viral protein coffee so you do not have to', s: 'neutral' },
    ],
    comments: [
      { x: 'Made it this morning, honestly delicious.', s: 'positive' },
      { x: '$9 for a coffee with protein powder in it is insane.', s: 'negative' },
      { x: 'What protein powder did you use?', s: 'neutral' },
      { x: 'Proteinmaxxing is the new keto.', s: 'neutral' },
      { x: 'This helped me hit my protein goal for the first time.', s: 'positive' },
      { x: 'Hard pass, coffee should be coffee.', s: 'negative' },
    ],
  },
  {
    key: 'winterarc',
    topic: 'Lifestyle',
    weight: 0.8,
    keywords: ['winter arc', 'seasonal depression'],
    hashtags: ['winterarc', 'selfcare'],
    subreddits: [{ name: 'r/HealthyHabitsDaily' }, { name: 'r/WinterWellnessCA', region: 'CA' }, { name: 'r/SelfImprovementNA' }],
    reddit: [
      { t: 'My winter arc plan: realistic edition', x: 'Gym 3x a week, sunlight lamp in the morning, one new recipe a week. Nothing extreme.', s: 'positive' },
      { t: 'Seasonal depression hits different in {city}', x: 'Dark at 4:30pm. Anyone have routines that actually help?', s: 'negative' },
      { t: 'Is the "winter arc" thing helping anyone or just more pressure?', x: 'Feels motivating for a week and then guilt-inducing.', s: 'neutral' },
    ],
    tiktok: [
      { x: 'Day 18 of my winter arc ❄️ 6am routine', s: 'positive' },
      { x: 'Winter arc but make it cozy and realistic', s: 'positive' },
      { x: 'Seasonal depression tips that actually helped me', s: 'positive' },
      { x: 'Nobody talks about how hard the winter arc is when it is -20', s: 'negative' },
    ],
    comments: [
      { x: 'The sunlight lamp changed my mornings.', s: 'positive' },
      { x: 'I am in my hibernation arc and that is fine.', s: 'neutral' },
      { x: 'Seasonal depression is no joke, glad you are talking about it.', s: 'neutral' },
      { x: 'Lasted 4 days lol', s: 'negative' },
      { x: 'Saving this for tomorrow morning.', s: 'positive' },
    ],
  },
]

const GENERIC_COMMENTS: Tpl[] = [
  { x: 'This is so real.', s: 'neutral' },
  { x: 'Commenting so I can find this later.', s: 'neutral' },
  { x: 'Thank you for posting this, super helpful.', s: 'positive' },
  { x: 'Not the experience I have had at all.', s: 'negative' },
  { x: 'Source?', s: 'neutral' },
  { x: 'Love this, sending to my sister.', s: 'positive' },
  { x: 'Hard disagree, but I see your point.', s: 'negative' },
  { x: 'The comments on this post are gold.', s: 'positive' },
  { x: 'Why is nobody talking about this more?', s: 'neutral' },
  { x: 'This made my day 😂', s: 'positive' },
]
const OPENERS = ['', '', '', 'Honestly, ', 'Ngl ', 'Same here. ', 'Canadian here — ', 'Okay but ', 'Agreed. ', 'Lol ', 'Real talk: ']
const GENERIC_TAGS = ['fyp', 'foryou', 'viral', 'storytime']
const TIKTOK_SUFFIX = ['', '', '', ' pt. 2', ' (day {n})', ' 👀', ' — thoughts?', ' 🫶', ' #storytime', ' (be honest)', ' — part {n}', ' 😅']
const REDDIT_SUFFIX = ['', '', '', '', ' (update)', ' — {city} edition', ' [long post]', ' — am I wrong?', ' (serious)', ' — 6 month check-in']
const vary = (s: string, suffixes: string[]) => s + pick(suffixes).replace('{n}', String(int(2, 9)))

// ---------- generation ----------
const NOW = new Date()
NOW.setSeconds(0, 0)
const NOW_MS = NOW.getTime()
const DAY = 86_400_000
const HOUR = 3_600_000
const DAYS = 30

function fill(s: string, region: Region) {
  const amt = int(110, 240)
  return s
    .replace(/\{city\}/g, pick(region === 'CA' ? CA_CITIES : US_CITIES))
    .replace(/\{amt\}/g, String(region === 'CA' ? amt + 20 : amt))
    .replace(/\{amt2\}/g, String(Math.round(amt * between(1.12, 1.35))))
    .replace(/\{pct\}/g, String(int(14, 31)))
}

function emergingRate(theme: Theme, daysAgo: number): number {
  if (!theme.emerging) return theme.weight * between(0.8, 1.2)
  const k = theme.emerging.startDaysAgo - daysAgo // 0 on start day
  if (k < 0) return daysAgo < 12 ? 0.06 : 0
  return theme.weight * (1.6 + k * 1.5) // ramps up each day
}

const items: Item[] = []
let idCounter = 0
const nextId = (p: string) => `${p}_${(++idCounter).toString(36).padStart(5, '0')}`

function engagement(platform: Platform, type: 'post' | 'comment', boost: number) {
  if (platform === 'reddit') {
    if (type === 'post') {
      const up = Math.round(lognormal(70, 1.25) * boost) + 1
      return { likes: up, views: Math.round(up * between(18, 45)), shares: Math.round(up * between(0.01, 0.06)), extraComments: Math.round(up * between(0.02, 0.15)) }
    }
    return { likes: Math.round(lognormal(6, 1.1) * boost), views: 0, shares: 0, extraComments: 0 }
  }
  if (type === 'post') {
    const views = Math.round(lognormal(16_000, 1.35) * boost) + 300
    const likes = Math.round(views * between(0.04, 0.13))
    return { likes, views, shares: Math.round(likes * between(0.03, 0.14)), extraComments: Math.round(likes * between(0.008, 0.03)) }
  }
  return { likes: Math.round(lognormal(14, 1.4) * boost), views: 0, shares: 0, extraComments: 0 }
}

function commentText(theme: Theme, region: Region): Tpl {
  const base = rand() < 0.72 ? pick(theme.comments) : pick(GENERIC_COMMENTS)
  let opener = pick(OPENERS)
  if (opener.startsWith('Canadian') && region !== 'CA') opener = ''
  const x = fill(opener ? opener + base.x.charAt(0).toLowerCase() + base.x.slice(1) : base.x, region)
  return { x, s: base.s }
}

function addComments(post: Item, theme: Theme, parent: Item, depth: number, boost: number) {
  const maxDepth = post.platform === 'reddit' ? 3 : 2
  if (depth > maxDepth) return 0
  const lambda =
    depth === 1 ? (post.platform === 'reddit' ? 1.95 : 1.65) * (theme.emerging ? 1.3 : 1) : depth === 2 ? 0.55 : 0.35
  const n = Math.min(poisson(lambda), depth === 1 ? 8 : 3)
  let count = 0
  for (let i = 0; i < n; i++) {
    const parentMs = new Date(parent.createdAt).getTime()
    let t = parentMs + Math.round(lognormal(2.5, 1.2) * HOUR * (depth === 1 ? 1 : 0.6)) + 60_000
    if (t > NOW_MS) t = NOW_MS - int(1, 40) * 60_000
    if (t < parentMs) t = parentMs + 60_000
    const ct = commentText(theme, post.region)
    const tags = post.platform === 'tiktok' && rand() < 0.12 ? [pick(theme.hashtags)] : []
    const e = engagement(post.platform, 'comment', boost)
    const c: Item = {
      id: nextId(post.platform === 'reddit' ? 'rc' : 'tc'),
      platform: post.platform,
      type: 'comment',
      parentId: parent.id,
      rootId: post.id,
      depth,
      community: post.community,
      author: handle(),
      title: null,
      text: ct.x,
      hashtags: tags,
      createdAt: new Date(t).toISOString(),
      likes: e.likes,
      comments: 0,
      shares: 0,
      views: 0,
      sentiment: ct.s,
      topic: post.topic,
      region: post.region,
    }
    items.push(c)
    count++
    const replies = addComments(post, theme, c, depth + 1, boost)
    c.comments = replies
    count += replies
  }
  return count
}

for (let daysAgo = DAYS - 1; daysAgo >= 0; daysAgo--) {
  for (const theme of THEMES) {
    const n = poisson(emergingRate(theme, daysAgo))
    for (let i = 0; i < n; i++) {
      const platform: Platform = theme.emerging ? (rand() < 0.58 ? 'tiktok' : 'reddit') : rand() < 0.52 ? 'reddit' : 'tiktok'
      const sub = pick(theme.subreddits)
      const region: Region = platform === 'reddit' && sub.region ? sub.region : rand() < 0.73 ? 'US' : 'CA'
      const tpl = pick(platform === 'reddit' ? theme.reddit : theme.tiktok)
      // rolling day windows ending "now": daysAgo=0 means the last 24h
      const t = NOW_MS - daysAgo * DAY - Math.floor(rand() * DAY)
      const boost = theme.emerging && daysAgo <= theme.emerging.startDaysAgo ? between(1.8, 3.6) : 1
      const e = engagement(platform, 'post', boost)
      const tags =
        platform === 'tiktok'
          ? [...sample(theme.hashtags, int(1, Math.min(3, theme.hashtags.length))), ...(rand() < 0.6 ? [pick(GENERIC_TAGS)] : [])]
          : rand() < 0.08
            ? [theme.hashtags[0]]
            : []
      const post: Item = {
        id: nextId(platform === 'reddit' ? 'rp' : 'tp'),
        platform,
        type: 'post',
        parentId: null,
        rootId: '',
        depth: 0,
        community: platform === 'reddit' ? sub.name : '#' + tags[0],
        author: handle(),
        title: platform === 'reddit' ? fill(vary(tpl.t ?? '', REDDIT_SUFFIX), region) : null,
        text: fill(platform === 'tiktok' ? vary(tpl.x, TIKTOK_SUFFIX) : tpl.x, region),
        hashtags: tags,
        createdAt: new Date(t).toISOString(),
        likes: e.likes,
        comments: 0,
        shares: e.shares,
        views: e.views,
        sentiment: tpl.s,
        topic: theme.topic,
        region,
      }
      post.rootId = post.id
      items.push(post)
      const n2 = addComments(post, theme, post, 1, boost)
      post.comments = n2 + e.extraComments
    }
  }
}

items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

// ---------- trends ----------
const dayIndex = (iso: string) => Math.floor((NOW_MS - new Date(iso).getTime()) / DAY)
const dateLabel = (daysAgo: number) => new Date(NOW_MS - daysAgo * DAY).toISOString().slice(0, 10)

const termDefs: { term: string; type: TermType; topic: Topic }[] = []
for (const th of THEMES) {
  for (const k of th.keywords) termDefs.push({ term: k, type: 'keyword', topic: th.topic })
  for (const h of th.emerging ? th.hashtags.slice(0, 1) : th.hashtags) termDefs.push({ term: '#' + h, type: 'hashtag', topic: th.topic })
}
const termHits = termDefs.map((d) => items.filter((it) => matchesTerm(it, d.term, d.type)))
const terms: TrendTerm[] = termDefs.map((d, i) => {
  const hits = termHits[i]
  const daily = Array.from({ length: DAYS }, (_, k) => ({ date: dateLabel(DAYS - 1 - k), reddit: 0, tiktok: 0 }))
  for (const it of hits) {
    const di = dayIndex(it.createdAt)
    if (di >= 0 && di < DAYS) daily[DAYS - 1 - di][it.platform]++
  }
  const ids = new Set(hits.map((h) => h.id))
  const related = termDefs
    .map((o, j) => ({ term: o.term, n: j === i ? -1 : termHits[j].filter((h) => ids.has(h.id)).length }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
    .map((r) => r.term)
  const firstSeen = hits.length ? hits.reduce((m, h) => (h.createdAt < m ? h.createdAt : m), hits[0].createdAt) : NOW.toISOString()
  return { term: d.term, type: d.type, topic: d.topic, related, firstSeen, daily }
})

// ---------- jobs & runs ----------
const SCHEDULE_MS = { hourly: HOUR, every6h: 6 * HOUR, daily: DAY, manual: 0, custom: HOUR } as const
const ERRORS = [
  'Source rate limit reached, will retry next run',
  'Request timed out after 30s while fetching page 4',
  'Upstream returned 503 Service Unavailable',
  'Partial results: comment pagination token expired',
]
const iso = (ms: number) => new Date(ms).toISOString()

function baseJob(p: Partial<Job> & Pick<Job, 'id' | 'name' | 'schedule' | 'status'>): Job {
  return {
    includeKeywords: [],
    excludeKeywords: [],
    hashtags: [],
    platforms: ['reddit', 'tiktok'],
    allReddit: true,
    subreddits: [],
    tiktokMode: 'hashtags',
    tiktokHashtags: [],
    region: 'both',
    startDate: iso(NOW_MS - 14 * DAY),
    endDate: null,
    backfill: '7d',
    includeComments: true,
    maxCommentsPerPost: 50,
    minEngagement: 0,
    createdAt: iso(NOW_MS - 14 * DAY - 2 * HOUR),
    lastRunAt: null,
    nextRunAt: null,
    itemsCollected: 0,
    ...p,
  }
}

const jobs: Job[] = [
  baseJob({
    id: 'job_grocery',
    name: 'Grocery inflation pulse',
    includeKeywords: ['grocery prices', 'shrinkflation', 'food inflation'],
    excludeKeywords: ['giveaway'],
    hashtags: ['#groceryprices', '#shrinkflation'],
    allReddit: false,
    subreddits: ['r/GroceryWatchUS', 'r/FrugalNorth', 'r/BudgetMealsUSA'],
    tiktokHashtags: ['#groceryprices', '#groceryhaul'],
    schedule: 'every6h',
    status: 'active',
    backfill: '30d',
  }),
  baseJob({
    id: 'job_ai_work',
    name: 'AI at work (agents & tools)',
    includeKeywords: ['ai agent', 'ai tools', 'agentic', 'automation'],
    hashtags: ['#aiagents', '#aitools'],
    tiktokMode: 'keywords',
    schedule: 'hourly',
    status: 'active',
    startDate: iso(NOW_MS - 6 * DAY),
    createdAt: iso(NOW_MS - 6 * DAY - HOUR),
    backfill: '7d',
    minEngagement: 10,
  }),
  baseJob({
    id: 'job_dating',
    name: 'Dating culture Q4',
    includeKeywords: ['dating apps', 'swipe fatigue', 'run club'],
    hashtags: ['#datingtok', '#runclubdating'],
    tiktokHashtags: ['#datingtok', '#runclubdating', '#swipefatigue'],
    schedule: 'daily',
    status: 'paused',
    region: 'US',
  }),
  baseJob({
    id: 'job_nobuy',
    name: 'No-buy & budgeting — TikTok',
    includeKeywords: ['no-buy', 'budget', 'cash stuffing'],
    hashtags: ['#nobuy2027', '#budgettok', '#cashstuffing'],
    platforms: ['tiktok'],
    tiktokHashtags: ['#nobuy2027', '#budgettok', '#cashstuffing', '#underconsumptioncore'],
    schedule: 'every6h',
    status: 'failed',
    startDate: iso(NOW_MS - 10 * DAY),
    createdAt: iso(NOW_MS - 10 * DAY - HOUR),
  }),
  baseJob({
    id: 'job_rto',
    name: 'Return-to-office sentiment',
    includeKeywords: ['return to office', 'commute', 'hybrid'],
    hashtags: ['#rto', '#corporatetok'],
    allReddit: false,
    subreddits: ['r/OfficeReturnTalk', 'r/RemoteWorkersCA', 'r/WorkLifeTalk'],
    schedule: 'daily',
    status: 'completed',
    startDate: iso(NOW_MS - 21 * DAY),
    endDate: iso(NOW_MS - 2 * DAY),
    createdAt: iso(NOW_MS - 21 * DAY - HOUR),
    backfill: '30d',
  }),
]

const runs: JobRun[] = []
let runCounter = 0
for (const job of jobs) {
  const step = SCHEDULE_MS[job.schedule]
  const start = Math.max(new Date(job.startDate).getTime(), NOW_MS - 14 * DAY)
  let end = NOW_MS - int(5, 40) * 60_000
  if (job.status === 'paused') end = NOW_MS - 2 * DAY - 5 * HOUR
  if (job.endDate) end = new Date(job.endDate).getTime()
  const scale = { hourly: 1, every6h: 4, daily: 14, manual: 1, custom: 1 }[job.schedule]
  let t = start
  let total = 0
  let first = true
  while (t <= end) {
    const isLast = t + step > end
    const forcedFail = job.status === 'failed' && isLast
    const failed = forcedFail || rand() < 1 / 15
    const found = failed ? int(0, 6) : Math.round(between(8, 40) * scale * (first ? 3 : 1))
    const dup = failed ? 0 : Math.round(found * between(0.05, 0.3))
    const run: JobRun = {
      id: `run_${(++runCounter).toString(36).padStart(4, '0')}`,
      jobId: job.id,
      startedAt: iso(t + int(0, 90) * 1000),
      status: failed ? 'failed' : 'success',
      itemsFound: found,
      newItems: found - dup,
      duplicates: dup,
      durationMs: int(failed ? 4_000 : 12_000, failed ? 30_000 : 140_000),
      ...(failed ? { error: forcedFail ? 'Authentication with source expired — reconnect required' : pick(ERRORS) } : {}),
    }
    runs.push(run)
    total += run.newItems
    job.lastRunAt = run.startedAt
    t += step
    first = false
  }
  job.itemsCollected = total
  job.nextRunAt = job.status === 'active' ? iso(new Date(job.lastRunAt!).getTime() + step) : null
}
runs.sort((a, b) => b.startedAt.localeCompare(a.startedAt))

// ---------- sources ----------
const sources: Source[] = [
  { id: 'reddit', name: 'Reddit', status: 'demo', description: 'Posts and threaded comments from public subreddits.', collects: ['Posts', 'Comments', 'Upvotes', 'Subreddit'], color: '#FF4500' },
  { id: 'tiktok', name: 'TikTok', status: 'demo', description: 'Video captions, hashtags and comment text (no video or audio).', collects: ['Captions', 'Hashtags', 'Comments', 'Views & likes'], color: '#111111' },
]

// ---------- write ----------
mkdirSync(OUT, { recursive: true })
const generatedAt = NOW.toISOString()
writeFileSync(join(OUT, 'items.json'), JSON.stringify({ generatedAt, items }))
writeFileSync(join(OUT, 'trends.json'), JSON.stringify({ generatedAt, terms }, null, 1))
writeFileSync(join(OUT, 'jobs.json'), JSON.stringify({ generatedAt, jobs }, null, 2))
writeFileSync(join(OUT, 'job_runs.json'), JSON.stringify({ generatedAt, runs }, null, 1))
writeFileSync(join(OUT, 'sources.json'), JSON.stringify(sources, null, 2))

const posts = items.filter((i) => i.type === 'post').length
console.log(`items: ${items.length} (${posts} posts, ${items.length - posts} comments)`)
console.log(`trend terms: ${terms.length}, jobs: ${jobs.length}, runs: ${runs.length}`)
for (const th of THEMES.filter((t) => t.emerging)) {
  const hits = items.filter((i) => matchesTerm(i, th.keywords[0], 'keyword'))
  const last3 = hits.filter((i) => dayIndex(i.createdAt) < 3).length
  console.log(`  emerging "${th.keywords[0]}": ${hits.length} total, ${last3} in last 3 days`)
}
