/* The 90-day content programme: 11 January to 11 April 2027, 13 weeks, four entries a week.
   Factual claims use only the sources cited on the website. Slides are rendered by render.mjs. */
const SITE = 'https://kolmangrains.netlify.app';
export const START = '2027-01-11';
const S = {
  fao: 'FAO, SDG indicator 12.3.1, 2023', unbs: 'Uganda National Bureau of Standards, maize traders’ poster (East African standard)', purdue: 'Purdue Extension E-265-W (2015)',
  icrisat: 'Ng’ang’a et al., Journal of Stored Products Research (2016)', trial: 'Pretari, Hoffmann and Tian, Journal of Stored Products Research 82 (2019)', co2: 'Ileleji et al., Applied Engineering in Agriculture 22(2) (2006)', rice: 'Rice Knowledge Bank Assam, drying factsheet', bank: 'World Bank, Missing Food (2011)'
};
export const AUDIENCES = { farm: 'Farmers and farmer groups', coop: 'Cooperative and collection centre managers', trade: 'Grain traders, millers and warehouse operators', prog: 'NGOs, programmes and public buyers' };
export const PILLARS = { measure: 'Measure', dry: 'Dry', store: 'Store', watch: 'Watch', value: 'Why it matters' };
export const CAMPAIGNS = [
  { key: 'launch', name: 'Four jobs after harvest', weeks: [1, 1], audience: 'All audiences', objective: 'Introduce Kolman Grains and what it helps with. Send people to the website.', message: 'Drying, testing, storing and watching grain are four jobs. We help with each of them.' },
  { key: 'number', name: 'Know your number', weeks: [2, 3], audience: AUDIENCES.farm + '; ' + AUDIENCES.trade, objective: 'Make moisture testing a habit and bring enquiries about grain analysers.', message: 'Measure moisture before you store, buy or sell.' },
  { key: 'dry', name: 'Dry it right', weeks: [4, 5], audience: AUDIENCES.farm + '; ' + AUDIENCES.prog, objective: 'Help people pick a drying method that suits their site. Bring drying enquiries.', message: 'There is no best dryer, only the one that matches your busiest day.' },
  { key: 'seal', name: 'Seal it in', weeks: [6, 8], audience: AUDIENCES.farm + '; ' + AUDIENCES.coop, objective: 'Teach correct hermetic storage and bring storage enquiries.', message: 'A sealed bag is only as good as the grain and the knot.' },
  { key: 'watch', name: 'Listen to the grain', weeks: [9, 10], audience: AUDIENCES.trade, objective: 'Explain what monitoring can and cannot do. Bring monitoring enquiries from store operators.', message: 'Sensors tell you which store to visit first.' },
  { key: 'tonne', name: 'Make every tonne count', weeks: [11, 13], audience: AUDIENCES.coop + '; ' + AUDIENCES.prog, objective: 'Connect careful handling with income, trust and resources. Start conversations with programmes.', message: 'Find the step where you lose most, and spend there first.' }];
const link = (p, c, pl) => `${SITE}/${p}?utm_source=${pl}&utm_medium=${{ email: 'email', print: 'print', website: 'internal' }[pl] || 'social'}&utm_campaign=${c}`;
export const ENTRIES = [];
const add = (week, day, platform, format, campaign, pillar, audience, objective, title, caption, cta, page, tags, brief, slides) => {
  const code = `W${String(week).padStart(2, '0')}-${{ linkedin: 'LI', instagram: 'IG', facebook: 'FB', whatsapp: 'WA', email: 'EM', website: 'WEB', youtube: 'YT', print: 'PR' }[platform]}${ENTRIES.some(e => e.week === week && e.platform === platform) ? '2' : ''}`;
  ENTRIES.push({ code, week, date: new Date(Date.parse(START) + ((week - 1) * 7 + day) * 864e5).toISOString().slice(0, 10), platform, format, campaign, pillar: PILLARS[pillar], audience: AUDIENCES[audience], objective, title, caption: caption.trim(), cta, link: link(page, campaign, platform), hashtags: tags, brief, slides });
};
const MON = 0; const WED = 2; const THU = 3; const FRI = 4;

/* Week 1 */
add(1, MON, 'linkedin', 'Single image', 'launch', 'value', 'coop', 'Awareness', 'Harvest is not the finish line', `
Bringing in a good crop is hard work. Keeping it good for six months takes a different kind of work.

After harvest, grain needs four things: to be dried in time, tested honestly, stored so that insects and damp stay out, and checked while it waits.

Kolman Grains works on those four jobs. We help farmers, cooperatives, traders and programmes choose equipment that fits their crop, their volume and their site.

Tell us what you store and where. We will help you work out which step needs attention first.`, 'Tell us what you are storing', 'pages/contact', '#PostHarvest #GrainStorage #Agriculture', 'Launch post. Plain green field, large type, no photograph. The line should be readable on a phone without opening the image.', [{ k: 'say', theme: 'green', h: 'Harvest is not the finish line.', s: 'Dry it. Test it. Store it. Watch it.' }]);
add(1, WED, 'instagram', 'Carousel', 'launch', 'value', 'farm', 'Awareness', 'Four jobs after harvest', `
Four jobs stand between a good harvest and good grain six months later. Swipe through them.

1. Dry it before mould gets a start.
2. Test it, so you know and do not guess.
3. Store it where insects and damp cannot follow.
4. Watch it, because grain changes quietly.

Which one is hardest where you are? Tell us in the comments.`, 'Comment with your hardest job', 'index', '#Maize #PostHarvest #FarmersOfKenya #GrainCare', 'Six slides. One job per slide with a large number. Same layout on each so the swipe feels like one piece.', [{ k: 'cover', theme: 'green', h: 'Four jobs after harvest', s: 'Swipe', art: 'chain' }, { k: 'step', n: 1, h: 'Dry it', s: 'Before mould gets a start. Wet grain gives you days, not weeks.' }, { k: 'step', n: 2, h: 'Test it', s: 'A meter tells you what your hand cannot.' }, { k: 'step', n: 3, h: 'Store it', s: 'Sealed, raised and away from the wall.' }, { k: 'step', n: 4, h: 'Watch it', s: 'Look at every bag at least once a month.' }, { k: 'end', h: 'Which one is hardest for you?', s: 'Tell us in the comments.' }]);
add(1, THU, 'facebook', 'Question post', 'launch', 'value', 'farm', 'Engagement', 'Where does your grain go missing?', `
Think back to your last harvest. Where did you lose the most grain?

A. In the field, waiting to be harvested
B. On the drying ground
C. At shelling
D. In the store
E. On the road

Write the letter, and what happened if you feel like telling us. We will use your answers to choose what we explain next.`, 'Answer with a letter', 'pages/learn', '#PostHarvestLoss #Farming', 'Five lettered rows on white. Reply to every comment within a working day. Do not publish anyone’s answer elsewhere without asking.', [{ k: 'list', letters: true, h: 'Where did you lose the most grain last season?', items: ['In the field', 'On the drying ground', 'At shelling', 'In the store', 'On the road'] }]);
add(1, FRI, 'website', 'Homepage feature', 'launch', 'value', 'coop', 'Website visits to guides', 'Free grain guides, open to everyone', `
Practical guides on drying, moisture, sealed storage and monitoring. Each one lists its sources, and none of them asks for your email address.`, 'Read the guides', 'pages/learn', '', 'Wide banner for the website and for partners who want to link to the knowledge centre. Text sits left, bag diagram right.', [{ k: 'banner', w: 1600, h2: 600, theme: 'tint', h: 'Free grain guides, open to everyone', s: 'Drying, moisture, storage and monitoring, with every source listed.', art: 'bag' }]);
/* Week 2 */
add(2, MON, 'linkedin', 'Single image', 'number', 'measure', 'trade', 'Consideration', '13.5% settles the argument', `
Many disputes at the weighbridge are really about water.

For maize, the East African standard sets a maximum moisture content of 13.5% for every grade. A buyer who tests in front of the seller, with a meter set to the right crop, has a number both sides can see.

Three habits make that number worth trusting:
• Sample several bags, not one.
• Take at least three readings and average them.
• Keep the meter on the setting for the crop you are testing.

What does your intake routine look like?`, 'See how moisture meters work', 'pages/grain-analysers', '#GrainTrade #Maize #QualityControl', 'One very large figure. The source must stay on the image.', [{ k: 'number', theme: 'white', n: '13.5%', h: 'The moisture limit for maize, in every grade.', src: S.unbs }]);
add(2, WED, 'instagram', 'Carousel', 'number', 'measure', 'farm', 'Education', 'Five steps to a moisture reading you can trust', `
A moisture meter gives you a number every time. These five steps make it the right number.

Save this for the next time you test.

And if two readings on the same lot are far apart, the meter may be fine. The lot may be uneven.`, 'Save this post', 'pages/articles/grain-moisture-guide', '#MoistureMeter #Maize #GrainQuality #FarmTips', 'Seven slides. Numbered, one instruction each, short enough to read while standing at a scale.', [{ k: 'cover', theme: 'dark', h: 'A moisture reading you can trust', s: 'Five steps', art: 'meter' }, { k: 'step', n: 1, h: 'Sample widely', s: 'Several bags, several depths. The top handful only tells you about the top.' }, { k: 'step', n: 2, h: 'Mix it', s: 'Combine the samples, then test portions of the mix.' }, { k: 'step', n: 3, h: 'Check the setting', s: 'A maize setting will mislead you on beans.' }, { k: 'step', n: 4, h: 'Let it cool', s: 'Grain straight from the dryer can read wrongly.' }, { k: 'step', n: 5, h: 'Repeat', s: 'Take three readings or more. Use the average.' }, { k: 'end', h: 'Keep this for harvest', s: 'Full guide on our website.' }]);
add(2, THU, 'facebook', 'Infographic', 'number', 'measure', 'farm', 'Education', 'How much water is in your bag?', `
Here is a 100 kg bag of maize at 13% moisture. 87 kg of it is food. 13 kg of it is water.

That water matters. Too much, and mould can grow. Too little, and you have paid to dry away weight you could have sold.

Moisture content is simply the share of the total weight that is water. Now you can explain it to somebody else.`, 'Share it with your group', 'pages/articles/grain-moisture-guide', '#Maize #GrainMoisture', 'Bag diagram divided to scale: 13 parts water, 87 parts dry matter.', [{ k: 'art', art: 'water', h: 'What is in a 100 kg bag at 13%?', s: '87 kg is grain. 13 kg is water.' }]);
add(2, FRI, 'email', 'Newsletter', 'number', 'measure', 'coop', 'Consideration', 'The one number to know before you store', `
Subject: The one number to know before you store
Preview: It takes ten minutes and decides the next six months.

Hello,

If you measure one thing about your grain this season, measure moisture. It decides whether mould can grow, how long the grain will keep and what a buyer will pay.

For maize, the East African standard sets a maximum of 13.5%. Long storage and seed call for drier grain than that.

Our guide shows how to sample, how to set the meter and how drying changes weight. It is free and takes five minutes to read.

If you are choosing a meter, reply and tell us your crops and roughly how many bags you test in a day.

Kolman Grains`, 'Read the moisture guide', 'pages/articles/grain-moisture-guide', '', 'Send only to contacts who have agreed to receive marketing. Include an unsubscribe link and the company’s postal address once confirmed.', [{ k: 'banner', w: 1200, h2: 480, theme: 'green', h: 'The one number to know before you store', art: 'meter' }]);
/* Week 3 */
add(3, MON, 'linkedin', 'Infographic', 'number', 'measure', 'trade', 'Education', 'Where did 80 kilograms go?', `
You dry 1,000 kg of maize from 20% to 13% moisture. You weigh it again and get about 920 kg.

Nobody took the missing 80 kg. It was water.

The sum is simple:
final weight = starting weight × (100 − starting moisture) ÷ (100 − final moisture)
1,000 × 80 ÷ 87 = about 920 kg

Put this on the wall of your intake office. When both sides know it, the conversation changes from suspicion to arithmetic.`, 'Save the formula', 'pages/articles/grain-moisture-guide', '#GrainTrade #Warehousing #Milling', 'Two bars drawn to scale with the formula beneath.', [{ k: 'art', art: 'weight', h: '1,000 kg goes in. 920 kg comes out.', s: 'Drying from 20% to 13% removes about 80 kg of water.' }]);
add(3, WED, 'instagram', 'Reel', 'number', 'measure', 'farm', 'Awareness', 'One handful or ten?', `
One handful from the top of one bag. Ten handfuls from ten places. Same grain, different answer.

Before you trust the meter, look at how you took the sample.`, 'Follow for one grain tip a week', 'pages/articles/grain-moisture-guide', '#FarmTips #Maize #Reels', `Film on a phone, vertical, 25 seconds. The company must film this with its own meter and grain.
0–3 s: hand takes one scoop from the top of a bag. Text: “One handful”.
3–8 s: meter reading.
8–17 s: scoops from top, middle and bottom of several bags into a bucket, then mixed. Text: “Ten handfuls”.
17–22 s: meter reading again.
22–25 s: both numbers side by side. Text: “Which one would you trust?”
Use the readings you really get. If they match, say so and explain that the lot is even.`, [{ k: 'reel', theme: 'dark', h: 'One handful or ten?', s: 'How you sample changes the answer', art: 'meter' }]);
add(3, THU, 'whatsapp', 'Status', 'number', 'measure', 'farm', 'Education', 'Before you buy a moisture meter', `
Buying a moisture meter? Ask the seller four things:

1. Is it calibrated for the crops I grow?
2. How do I check it is still accurate?
3. Which batteries does it take, and can I get them here?
4. Who helps me if it stops working?

Ask us the same four.`, 'Reply with your crop', 'pages/grain-analysers', '', 'Status image, readable in five seconds. Send as a direct message only to people who asked to hear from us.', [{ k: 'story', theme: 'green', h: 'Buying a moisture meter? Ask four things.', items: ['Is it set up for my crops?', 'How do I check its accuracy?', 'Can I get the batteries here?', 'Who helps if it stops?'] }]);
add(3, FRI, 'facebook', 'Single image', 'number', 'measure', 'farm', 'Education', '“It feels dry” is not a number', `
Biting a kernel. Shaking a cupful to hear it rattle. Pushing an arm into the bag. Most of us learned to judge grain that way, and experience does count for something.

But your hand cannot tell 13% from 15%, and that difference can decide whether the bag keeps.

If you do not own a meter, ask who near you does: a cooperative, a trader, an extension officer. A borrowed reading is better than a confident guess.`, 'Tag someone who has a meter', 'pages/articles/grain-moisture-guide', '#GrainQuality #Farming', 'Photograph of kernels (public domain), headline over a solid panel.', [{ k: 'photo', img: 'maize-kernels', h: '“It feels dry” is not a number.', s: 'Your hand cannot tell 13% from 15%.' }]);
/* Week 4 */
add(4, MON, 'linkedin', 'Document carousel', 'dry', 'dry', 'coop', 'Consideration', 'Five questions before you choose a dryer', `
People often ask us which dryer is best. We answer with five questions, because the honest reply depends on them.

The second is the one most often skipped. Equipment sized for an average day fails on the busiest one, and the busiest day is exactly when the grain is wettest and the weather least kind.

Work through these with your team before you ask anyone for a price, including us.`, 'Send us your five answers', 'pages/grain-drying', '#GrainDrying #Cooperatives #PostHarvest', 'Seven pages, exported as PDF for LinkedIn. One question per page with a line on why it matters.', [{ k: 'cover', theme: 'green', h: 'Five questions before you choose a dryer', s: 'For cooperatives and stores', art: 'sun' }, { k: 'step', n: 1, h: 'How wet does it come in?', s: 'The wetter the grain, the less time you have.' }, { k: 'step', n: 2, h: 'How much arrives on the busiest day?', s: 'Size for the peak, not the average.' }, { k: 'step', n: 3, h: 'What is the weather at harvest?', s: 'If harvest meets the rains, sun alone is a risk.' }, { k: 'step', n: 4, h: 'What power do you have?', s: 'Even a solar dryer may need a fan.' }, { k: 'step', n: 5, h: 'What is the grain for?', s: 'Seed and milling rice need gentler drying than feed.' }, { k: 'end', h: 'Send us your five answers', s: 'We will tell you what fits, and what does not.' }]);
add(4, WED, 'instagram', 'Single image', 'dry', 'dry', 'farm', 'Education', 'A sheet and some training', `
A study in Meru and Tharaka-Nithi tested a whole package: training, drying sheets, a mobile dryer and sealed bags. Together they cut aflatoxin by more than half.

Most of the improvement seemed to come from the two cheapest parts, the training and the sheet.

So before anything else, get your maize off the soil and dry it promptly. Yes, we sell equipment, and yes, we still say start there.`, 'Read the study summary', 'pages/articles/kenya-aflatoxin-trial', '#Aflatoxin #Kenya #Maize #FoodSafety', 'Large “50%+” with source. Independent research: do not suggest that Kolman Grains took part.', [{ k: 'number', theme: 'orange', n: '50%+', h: 'Less aflatoxin with training, drying sheets, a dryer service and sealed bags.', s: 'Independent study, Meru and Tharaka-Nithi, Kenya.', src: S.trial }]);
add(4, THU, 'facebook', 'Checklist', 'dry', 'dry', 'farm', 'Education', 'Drying on a sheet, done well', `
Sun drying works. It works better when you treat it as a job and not something that happens by itself.

✔ Use a clean sheet or floor, never bare soil
✔ Spread it thin
✔ Turn it often
✔ Shade it when the sun is fierce
✔ Keep a cover within reach, day and night
✔ Stop when it reaches target

For rice, the guidance is to mix at least every 30 minutes, and to shade it above 50°C, or 42°C for seed.`, 'Print it for the drying ground', 'pages/articles/choosing-a-drying-method', '#SunDrying #Maize #Rice', 'Six ticked lines. Must stay legible when printed in black and white.', [{ k: 'list', h: 'Drying on a sheet, done well', items: ['Clean sheet, never bare soil', 'Spread it thin', 'Turn it often', 'Shade it in fierce sun', 'Cover ready, day and night', 'Stop at target moisture'], src: S.rice }]);
add(4, FRI, 'youtube', 'Video', 'dry', 'dry', 'coop', 'Education', 'Sun, solar or heated air? Choosing a drying method', `
Open sun costs almost nothing but needs constant work and dry weather. Covered solar protects the grain but slows under cloud. Heated air runs day and night but needs power or fuel and careful control.

This video sets the three side by side and finishes with the five questions that settle the choice.

Chapters
0:00 Why there is no best dryer
0:25 Open sun
0:55 Covered solar
1:25 Heated air
1:55 Five questions
Sources are listed in the guide on our website.`, 'Read the full guide', 'pages/articles/choosing-a-drying-method', '#GrainDrying #SolarDrying', `Two and a half minutes, one presenter from the company, filmed at a drying site with permission.
Open on wet grain and the question “How long have you got?”. Use the three-column table as the graphic for each section. Finish on the five questions, shown one at a time.
Do not show another company’s dryer without its permission.`, [{ k: 'thumb', theme: 'green', h: 'Sun, solar or heated air?', s: 'How to choose' }]);
/* Week 5 */
add(5, MON, 'linkedin', 'Single image', 'dry', 'dry', 'prog', 'Lead generation', 'Put training in the budget from day one', `
A note for anyone writing a post-harvest programme.

Equipment lines are easy to cost. Training often appears late, small, or not at all. Yet in one randomised trial in Kenya, most of the drop in aflatoxin seemed to come from training and simple drying sheets.

When we help plan a site, we ask three questions early:
• Who will use this every day, and who covers when they are away?
• What will they do when a reading looks wrong?
• Who pays for the second season of sheets, liners and batteries?

If you are planning for the coming season, we are happy to go through the list with you.`, 'Talk to us about a programme', 'pages/contact', '#FoodSecurity #PostHarvest #Aflatoxin', 'Text card for programme managers. Calm, no photograph.', [{ k: 'say', theme: 'dark', h: 'Put training in the budget from day one.', s: 'Not after the equipment arrives.', src: S.trial }]);
add(5, WED, 'instagram', 'Infographic', 'dry', 'dry', 'farm', 'Education', 'Three ways to dry, side by side', `
Sun. Solar. Heated air. Each has a good day and a bad day.

Look at the bottom row first. If you cannot live with the limit, the strengths will not help you.

What do you use now, and would you choose it again?`, 'Tell us what you use', 'pages/articles/choosing-a-drying-method', '#GrainDrying #Farming #SolarDrying', 'Three-column table. Keep each cell under nine words.', [{ k: 'table', h: 'Three ways to dry', cols: ['Open sun', 'Covered solar', 'Heated air'], rows: [['Good at', 'Almost no cost', 'Protects grain, free heat', 'Any weather, day or night'], ['Needs', 'Constant labour', 'Some floor space', 'Power or fuel'], ['Watch out', 'Rain, dust, animals', 'Slow under cloud', 'Overheating']] }]);
add(5, THU, 'whatsapp', 'Status', 'dry', 'dry', 'farm', 'Engagement', 'Rain on the way', `
Clouds building and grain still on the ground?

• Pull it into heaps first, then cover. Heaps cover faster than a spread.
• Weigh down the edges.
• Leave a channel so water runs away from the sheet.
• Open it up again as soon as the rain stops.
• Test before you bag. Do not assume.`, 'Forward to your group', 'pages/grain-drying', '', 'Hold this one and post it on a day when rain is forecast locally. The calendar date is only a guide.', [{ k: 'story', theme: 'dark', h: 'Rain coming? Grain still out?', items: ['Heap it, then cover it', 'Weigh down the edges', 'Let water run away', 'Open it when rain stops', 'Test before you bag'] }]);
add(5, FRI, 'print', 'Poster A3', 'dry', 'dry', 'coop', 'Education', 'Poster: keep it off the soil', `
Wall poster for collection centres, agrovet shops and extension offices. Free to print and share unchanged.`, 'Scan or visit our website for the guide', 'pages/articles/choosing-a-drying-method', '', 'A3 PDF, prints on two A4 sheets if needed. Leave a white box at the foot for a local contact.', [{ k: 'poster', h: 'Keep it off the soil', items: ['Dry on a clean sheet or floor', 'Spread it thin and turn it often', 'Cover it from rain and at night', 'Test it before you bag it'], src: S.rice }]);
/* Week 6 */
add(6, MON, 'linkedin', 'Single image', 'seal', 'store', 'coop', 'Education', 'Sealing does not fix damp grain', `
A sealed bag starves insects of oxygen. That is what it is for. It does not dry anything.

In a 35-week trial in Kenya, mould and aflatoxin did not rise significantly in hermetic bags when the maize went in below 14% moisture. Above that, they rose sharply in every kind of bag the researchers tested.

If you are introducing hermetic bags to members, introduce a moisture meter in the same week. One protects the investment in the other.`, 'See storage options', 'pages/grain-storage', '#HermeticStorage #Cooperatives #FoodSafety', 'Big 14%, short line, source on image.', [{ k: 'number', theme: 'green', n: '14%', h: 'Above this, mould rose sharply in every bag tested.', s: 'Dry first. Then seal.', src: S.icrisat }]);
add(6, WED, 'instagram', 'Carousel', 'seal', 'store', 'farm', 'Education', 'How to fill and seal a hermetic bag', `
Two plastic liners, one woven sack, six steps. Swipe, then save it for bagging day.

The step people rush is the fourth. Without enough free plastic at the top you cannot make a proper tie.

If your bag’s maker gives different instructions, follow theirs.`, 'Save for bagging day', 'pages/articles/hermetic-bag-guide', '#HermeticBags #GrainStorage #Maize', 'Eight slides. Bag diagram on the cover. Steps follow Purdue’s published guidance, in our own words.', [{ k: 'cover', theme: 'orange', h: 'How to fill and seal a hermetic bag', s: 'Six steps', art: 'bag' }, { k: 'step', n: 1, h: 'Check the liners', s: 'Hold them to the light. No holes, sound seams.' }, { k: 'step', n: 2, h: 'Nest the layers', s: 'A little grain in the inner liner helps it settle.' }, { k: 'step', n: 3, h: 'Fill gently', s: 'Shake as you go to drive out air pockets.' }, { k: 'step', n: 4, h: 'Leave a lip', s: 'You need free plastic to twist and tie.' }, { k: 'step', n: 5, h: 'Press, twist, tie', s: 'Each layer on its own, innermost first.' }, { k: 'step', n: 6, h: 'Label it', s: 'Crop, date and moisture reading.' }, { k: 'end', h: 'Save this for bagging day', s: 'Steps follow Purdue Extension guidance.' }]);
add(6, THU, 'facebook', 'Infographic', 'seal', 'store', 'farm', 'Education', 'Where the bags stand matters too', `
You filled it well and tied it tight. Now look at where it is going to stand.

• Raised off the floor, on planks or pallets
• Away from the wall, so you can walk round and rats cannot hide
• Out of direct sun
• Under a roof that does not drip

Go and look at your store tonight. How many of the four do you have?`, 'Count your four', 'pages/articles/hermetic-bag-guide', '#GrainStorage #FarmStore', 'Side view of a store: pallet, gap to wall, roof. Four labels.', [{ k: 'art', art: 'store', h: 'Four things a good stack needs', s: 'Raised. Clear of the wall. Shaded. Dry above.' }]);
add(6, FRI, 'email', 'Newsletter', 'seal', 'store', 'coop', 'Consideration', 'What a sealed bag does, and what it does not', `
Subject: What a sealed bag does, and what it does not
Preview: It stops insects. It will not rescue damp grain.

Hello,

Hermetic storage keeps outside air away from grain. The insects inside use up the oxygen and stop feeding, so there is no need for routine insecticide.

It will not dry grain, repair a torn liner or keep out a determined rat. So three things have to be right first: dry grain, a whole liner and a clean, raised place to stand.

Purdue University reports that bags last three seasons on average if the liners stay free of holes. That makes careful handling worth real money.

If you store for a group, tell us how many bags you hold at the peak and for how long. We can talk through whether bags or something larger would suit.

Kolman Grains`, 'Read the step-by-step guide', 'pages/articles/hermetic-bag-guide', '', 'Consented contacts only. Include an unsubscribe link.', [{ k: 'banner', w: 1200, h2: 480, theme: 'orange', h: 'What a sealed bag does, and what it does not', art: 'bag' }]);
/* Week 7 */
add(7, MON, 'linkedin', 'Infographic', 'seal', 'store', 'trade', 'Consideration', 'Bag, bulk bag or silo bag?', `
Hermetic storage comes in more sizes than most people expect. The choice usually comes down to how you take grain out again.

Household and farm bags suit people who open one at a time.
Bulk bags suit sites with a forklift or a loader.
Silo bags suit large volumes that leave in one go, on ground that is level and fenced.

The larger the bag, the more plastic there is to handle at the end of the season. Plan for that before you buy, and not after.`, 'Tell us your volume', 'pages/grain-storage', '#Warehousing #GrainStorage #Logistics', 'Three-column comparison. No capacities, because the supplied models are not confirmed.', [{ k: 'table', h: 'Which sealed format?', cols: ['Bags', 'Bulk bags', 'Silo bags'], rows: [['Suits', 'Homes and small groups', 'Sites with a loader', 'Large volumes'], ['Take out', 'One bag at a time', 'One lift at a time', 'Best in one go'], ['Plan for', 'Liner care', 'Lifting gear', 'Level, fenced ground']] }]);
add(7, WED, 'instagram', 'Reel', 'seal', 'store', 'farm', 'Education', 'The twist, the fold, the tie', `
Watch the hands, not the bag.

Press. Twist. Fold. Tie. Then do the next layer. The seal is made in the last ten seconds, and that is where most mistakes happen.`, 'Send this to whoever ties your bags', 'pages/articles/hermetic-bag-guide', '#HermeticStorage #FarmTips #Reels', `Vertical, 30 seconds, close on the hands. The company must film this with a bag it supplies.
0–4 s: open lip of the inner liner, air being pressed out.
4–12 s: twist until tight.
12–18 s: fold the twist over and tie.
18–25 s: repeat quickly on the second liner and the sack.
25–30 s: press the bag; show it staying firm. Text: “Firm means sealed. Slack means check.”
No music with words, so that people can add their own language.`, [{ k: 'reel', theme: 'green', h: 'Press. Twist. Fold. Tie.', s: 'Sealing a bag in 30 seconds', art: 'bag' }]);
add(7, THU, 'facebook', 'Story post', 'seal', 'store', 'farm', 'Engagement', 'Ten bags, month by month', `
An example, not a real family, but you may recognise it.

Ten bags of maize. Week two: it feels dry, but a borrowed meter says 15%, so they wait two more days. Month two: school fees, one bag opened, half sold, the rest sealed again. Month four: a rat has found a corner, so that bag moves to the kitchen first. Month six: grain is scarce, and theirs is still good.

Nothing clever happened. They measured, they opened one bag at a time and they looked every month.

Which of the three would make the biggest difference to you?`, 'Read the whole story', 'pages/articles/a-season-in-store', '#GrainStorage #FoodSecurity', 'Timeline with four points. The words “Illustrative example” must appear on the image.', [{ k: 'time', h: 'Ten bags of maize', tag: 'Illustrative example', items: [['Week 2', '15%. They wait two more days.'], ['Month 2', 'One bag opened, half sold, sealed again.'], ['Month 4', 'Rat hole found. That bag is eaten first.'], ['Month 6', 'Grain is scarce. Theirs is still good.']] }]);
add(7, FRI, 'website', 'Page banner', 'seal', 'store', 'coop', 'Enquiries', 'Planning storage for a group?', `
Tell us how many bags you hold at the peak, for how long, and what the site is like. We will help you compare formats.`, 'Ask about group storage', 'pages/contact', '', 'Wide banner for the storage page or a partner’s site.', [{ k: 'banner', w: 1600, h2: 600, theme: 'green', h: 'Planning storage for a group?', s: 'Start with your busiest week, not your average one.', art: 'bag' }]);
/* Week 8 */
add(8, MON, 'linkedin', 'Single image', 'seal', 'store', 'prog', 'Education', 'Seed is alive. Store it that way.', `
Food grain has to stay clean and sound. Seed has to stay alive as well.

That asks for more care at two points. It is dried more gently: guidance for rice seed is to shade it above 42°C, against 50°C for grain. And it is stored drier: Purdue advises below 13% before sealing seed in hermetic bags.

If your programme handles both, keep them apart from the first day and write “seed” on the bag. It is an easy mix-up and an expensive one.`, 'Ask about seed storage', 'pages/contact', '#Seed #SeedSystems #PostHarvest', 'Two-row comparison of seed and grain on dark green.', [{ k: 'table', theme: 'dark', h: 'Seed is alive', cols: ['Food grain', 'Seed'], rows: [['Shade rice above', '50°C', '42°C'], ['Before sealing', 'At or below your crop’s limit', 'Below 13%']], src: `${S.rice}; ${S.purdue}` }]);
add(8, WED, 'instagram', 'Carousel', 'seal', 'value', 'farm', 'Education', 'One more season from a liner', `
Use a liner for two seasons and you halve the plastic behind every bag of grain. It saves money as well.

Swipe for how to get there, and what to do when a liner has finally had enough.

One thing never to do: burn it.`, 'Save it for emptying day', 'pages/sustainability', '#Reuse #LessPlastic #GrainStorage', 'Five slides. Practical, not preachy.', [{ k: 'cover', theme: 'green', h: 'One more season from a liner', s: 'Reuse, then recycle', art: 'bag' }, { k: 'step', n: 1, h: 'Empty it carefully', s: 'Untie, do not cut. Keep sharp scoops away.' }, { k: 'step', n: 2, h: 'Clean and check it', s: 'Shake it out, hold it to the light, look for holes.' }, { k: 'step', n: 3, h: 'Give it a second job', s: 'No longer airtight? Use it where a seal is not needed.' }, { k: 'end', h: 'Never burn it', s: 'Keep worn plastic clean and apart for a recycler.' }]);
add(8, THU, 'whatsapp', 'Status', 'seal', 'watch', 'farm', 'Retention', 'Time for the monthly check', `
It is time to look at your bags.

• Is any plastic slack?
• Any holes, dust or insects on the outside?
• Any droppings on the floor?
• Any drips from the roof?

Found a damaged bag? Use that one first.`, 'Reply DONE when you have looked', 'pages/articles/hermetic-bag-guide', '', 'Can be reused on the first Thursday of every month.', [{ k: 'story', theme: 'green', h: 'Monthly bag check', items: ['Any slack plastic?', 'Holes, dust or insects?', 'Droppings on the floor?', 'Drips from the roof?'], foot: 'Damaged bag? Use it first.' }]);
add(8, FRI, 'youtube', 'Video', 'seal', 'store', 'coop', 'Education', 'Is the seal really holding?', `
A sealed bag looks the same as a leaking one from across the room. Up close there are signs: slack plastic, pinholes, insects on the outside.

For a definite answer, measure the oxygen inside. It should fall after sealing and stay down. We show what to look for and when a meter is worth having.

Chapters
0:00 Two bags, one problem
0:20 Look and feel
0:50 What oxygen tells you
1:30 What to do with a leaking bag`, 'Read the hermetic bag guide', 'pages/articles/hermetic-bag-guide', '#HermeticStorage #GrainQuality', `Two minutes. Set up one good bag and one with a pinhole a few days ahead, and film what is really measured.
Say plainly that a household does not need an oxygen analyser, but a warehouse might.`, [{ k: 'thumb', theme: 'dark', h: 'Is the seal really holding?', s: 'How to tell' }]);
/* Week 9 */
add(9, MON, 'linkedin', 'Infographic', 'watch', 'watch', 'trade', 'Education', 'The hot spot half a metre away', `
Grain is an excellent insulator. That is good news for its temperature and bad news for your sensors.

A temperature sensor may need to be within about half a metre of a hot spot to notice it. Hang three cables in a wide silo, and most of the grain is further away than that.

It does not make cables useless. It means a flat reading is not proof that all is well, so keep sampling, and consider a second kind of signal such as CO₂.

How far apart are yours?`, 'See monitoring options', 'pages/grain-monitoring', '#GrainMonitoring #Silo #Warehousing', 'Silo cross-section with cables, small sensing circles and a hot spot in between.', [{ k: 'art', art: 'cables', h: 'A hot spot can hide between cables', s: 'A sensor may need to be within about half a metre to notice it.' }]);
add(9, WED, 'instagram', 'Infographic', 'watch', 'watch', 'trade', 'Awareness', 'Grain breathes out', `
Insects breathe. Mould breathes. Damp grain breathes too. All of them give off CO₂.

The gas travels up through the grain to the space above it, so one sensor up there can notice trouble anywhere below. It cannot tell you where, or what. That part is still your job.`, 'Follow the series', 'pages/grain-monitoring', '#CO2 #GrainMonitoring #SmartFarming', 'Same silo drawing as Monday, now with gas rising to one sensor.', [{ k: 'art', art: 'co2', h: 'Grain breathes out', s: 'One sensor in the headspace can hear trouble below.' }]);
add(9, THU, 'facebook', 'Infographic', 'watch', 'watch', 'coop', 'Education', 'What the readings are telling you', `
Three patterns, three responses.

CO₂ up, temperature flat: something may be starting where the cables cannot see it. Take samples.
Both going up: treat it as an active hot spot. Act today.
Moisture up, the rest flat: check the roof and the walls before you blame the grain.

Print this and put it beside the screen.`, 'Print it for the store office', 'pages/articles/what-monitoring-tells-you', '#GrainStore #Cooperatives', 'Three rows: signal, meaning, action.', [{ k: 'table', h: 'What the readings tell you', cols: ['It may mean', 'Do this'], rows: [['CO₂ up, heat flat', 'Trouble out of reach', 'Take samples'], ['Both up', 'Active hot spot', 'Act today'], ['Moisture up', 'Leak or damp wall', 'Check the building']] }]);
add(9, FRI, 'email', 'Newsletter', 'watch', 'watch', 'trade', 'Consideration', 'They made a hot spot on purpose', `
Subject: They made a hot spot on purpose
Preview: What one careful experiment says about sensors.

Hello,

Researchers at Purdue University dripped water into a pocket of maize to make it spoil. Then they watched to see what would notice first.

CO₂ above the grain climbed from around 500 parts per million to between 1,500 and 2,300, closely following the heat in the middle of the pocket. In larger field tests the CO₂ sensor picked up spoilage earlier than the temperature cables.

They did not conclude that you should throw the cables away. They found the two useful together.

The work was done in the American Midwest, so normal readings in a warmer store will differ. Learn your own baseline first.

If you run a store and wonder whether monitoring would pay for itself, tell us its size and what you check today.

Kolman Grains`, 'Read the study summary', 'pages/articles/co2-hot-spot-study', '', 'Consented contacts only. Independent research: name the source, claim no involvement.', [{ k: 'banner', w: 1200, h2: 480, theme: 'dark', h: 'They made a hot spot on purpose', art: 'co2' }]);
/* Week 10 */
add(10, MON, 'linkedin', 'Single image', 'watch', 'watch', 'trade', 'Education', 'From 500 to 2,300', `
In a controlled trial, CO₂ above stored maize started at around 500 parts per million. As one small wet pocket spoiled, it rose to between 1,500 and 2,300.

The lesson is less about those exact figures than about the shape: a steady climb from what is normal for that store.

So the first job after fitting a sensor is a dull one. Write down the reading at the same time each day for a few weeks. After that, you know what a change looks like.`, 'Read about the trial', 'pages/articles/co2-hot-spot-study', '#CO2Monitoring #GrainStorage #Research', 'Simple rising line from 500 to a band of 1,500–2,300. Mark it as the published trial range, not a Kolman result.', [{ k: 'art', art: 'rise', h: 'From 500 to 2,300 ppm', s: 'CO₂ above the grain as one wet pocket spoiled.', src: S.co2 }]);
add(10, WED, 'instagram', 'Carousel', 'watch', 'watch', 'coop', 'Education', 'What a sensor will never do', `
A sensor never climbed a ladder, smelled a musty corner or moved a bag.

Swipe for four things that still need a person, then go and thank whoever looks after your store.`, 'Tag your store manager', 'pages/articles/what-monitoring-tells-you', '#StoreManager #GrainMonitoring', 'Six slides, a little humour, no jargon.', [{ k: 'cover', theme: 'dark', h: 'What a sensor will never do', s: 'Four jobs that need you', art: 'co2' }, { k: 'step', n: 1, h: 'Smell the air', s: 'Must is obvious to a nose and invisible on a chart.' }, { k: 'step', n: 2, h: 'Draw a sample', s: 'Only grain in your hand tells you which problem it is.' }, { k: 'step', n: 3, h: 'See the roof drip', s: 'Look up after every heavy rain.' }, { k: 'step', n: 4, h: 'Decide', s: 'A number is only useful if someone acts on it.' }, { k: 'end', h: 'Thank your store manager', s: 'Tag them here.' }]);
add(10, THU, 'linkedin', 'Document carousel', 'watch', 'watch', 'trade', 'Lead generation', 'Six questions for anyone selling you sensors', `
Ask these of every supplier, us included. A good one will have answers ready, and will admit where the system stops.

Our own favourite is number four. Batteries and network cover decide whether a system is still running in its second year.`, 'Put them to us', 'pages/contact', '#Procurement #GrainMonitoring #Warehousing', 'Eight pages, PDF for LinkedIn. Neutral tone. No competitor is named.', [{ k: 'cover', theme: 'orange', h: 'Six questions for anyone selling you sensors', s: 'Including us' }, { k: 'step', n: 1, h: 'What does it measure?', s: 'And what does it only estimate?' }, { k: 'step', n: 2, h: 'How far does each sensor see?', s: 'Ask for metres, not adjectives.' }, { k: 'step', n: 3, h: 'What happens when it alarms?', s: 'Who is told, how, and what should they do?' }, { k: 'step', n: 4, h: 'What if power or network fails?', s: 'Does it store readings and catch up?' }, { k: 'step', n: 5, h: 'Who owns the data?', s: 'Can you export it if you leave?' }, { k: 'step', n: 6, h: 'What does year two cost?', s: 'Batteries, subscriptions, calibration.' }, { k: 'end', h: 'Put these to us', s: 'We will answer in writing.' }]);
add(10, FRI, 'whatsapp', 'Status', 'watch', 'watch', 'coop', 'Education', 'The five-minute store walk', `
No sensors? You already have good ones.

LOOK up at the roof and down at the floor.
SMELL the air by the door before you get used to it.
LISTEN beside the stack. A heavy infestation can be heard.
FEEL whether any bag is warmer than the one beside it.
WRITE it down.

Same day every week.`, 'Pick your day and reply with it', 'pages/grain-monitoring', '', 'Status image with five verbs, large.', [{ k: 'story', theme: 'orange', h: 'The five-minute store walk', items: ['Look up and down', 'Smell by the door', 'Listen at the stack', 'Feel for a warm bag', 'Write it down'] }]);
/* Week 11 */
add(11, MON, 'linkedin', 'Infographic', 'tonne', 'value', 'prog', 'Awareness', '23 in every 100', `
The FAO estimates that 23% of food in sub-Saharan Africa was lost between harvest and the shop in 2023. For the world as a whole it was 13.3%.

Two notes before anyone quotes this. It covers all foods, not only grain. And cereals and pulses do better than fruit and vegetables, because dry grain keeps.

That second point is the encouraging one. Grain is where careful handling already works. The task is to make it ordinary.`, 'See where grain is lost', 'pages/articles/where-grain-is-lost', '#FoodLoss #SDG12 #FoodSecurity', 'Hundred-square grid with 23 filled, beside one with 13. Label it “all foods”.', [{ k: 'art', art: 'grid', h: 'Food lost between harvest and shop', s: 'All foods, 2023. Sub-Saharan Africa 23%. World 13.3%.', src: S.fao }]);
add(11, WED, 'instagram', 'Carousel', 'tonne', 'value', 'farm', 'Education', 'Follow the leak', `
Grain is rarely lost in one disaster. It goes a little at a time, at every step.

Swipe along the chain and stop at the slide that looks most like your place. That is where to start.`, 'Tell us which slide', 'pages/articles/where-grain-is-lost', '#PostHarvestLoss #Maize #Farming', 'Seven slides. A line runs across all of them so the chain reads as one.', [{ k: 'cover', theme: 'orange', h: 'Follow the leak', s: 'Five places grain disappears' }, { k: 'step', n: 1, h: 'In the field', s: 'Standing too long, it falls, is eaten or moulds.' }, { k: 'step', n: 2, h: 'On the drying ground', s: 'Rain, wind, birds and goats each take a share.' }, { k: 'step', n: 3, h: 'At shelling', s: 'Broken kernels let insects and mould in.' }, { k: 'step', n: 4, h: 'In the store', s: 'Insects, damp and rodents work for months.' }, { k: 'step', n: 5, h: 'On the road', s: 'Torn bags leak. Wet floors undo the drying.' }, { k: 'end', h: 'Which slide is yours?', s: 'Start there.' }]);
add(11, THU, 'facebook', 'Single image', 'tonne', 'measure', 'coop', 'Education', 'Weigh it four times', `
Want to know where your grain goes? Weigh it four times and write it down.

Off the field. After drying. Into the store. Out of the store.

One season of simple records will show which step deserves your money. It is often not the one people expect. We have made a one-page sheet you can print. The link is below.`, 'Print the record sheet', 'pages/articles/where-grain-is-lost', '#FarmRecords #Cooperatives', 'Four boxes in a row. Link the printable sheet W11-PR once it is on the website.', [{ k: 'list', h: 'Weigh it four times', numbered: true, items: ['Off the field', 'After drying', 'Into the store', 'Out of the store'] }]);
add(11, FRI, 'print', 'Record sheet A4', 'tonne', 'measure', 'coop', 'Education', 'Printable: four-weighings record sheet', `
A one-page sheet for recording weight and moisture at four points. Free to copy.`, 'Print one per crop, per season', 'pages/articles/where-grain-is-lost', '', 'A4 PDF with room for ten lots. Must work when photocopied.', [{ k: 'sheet', h: 'Four-weighings record sheet' }]);
/* Week 12 */
add(12, MON, 'linkedin', 'Single image', 'tonne', 'measure', 'coop', 'Consideration', 'The third option at the intake bay', `
A load arrives at 16% moisture. Your limit is 13.5%. Accept it and you risk the stack. Refuse it and you lose a member.

A centre with a dryer has a third option: dry it for a set fee, test it again, then buy it. If there is any sign of mould or contamination it stays out of the food store.

It only works if the fee is written on the wall, the farmer watches the meter, and each farm’s grain is tested separately.

Does your centre have a third option?`, 'Plan an intake routine with us', 'pages/articles/collection-centre', '#Cooperatives #GrainTrade #QualityControl', 'Three lines: accept, refuse, dry and retest. Third one highlighted. Example figures, not a client case.', [{ k: 'options', h: 'A load comes in at 16%', items: ['Accept it and risk the stack', 'Refuse it and lose a member', 'Dry it for a set fee and test again'], tag: 'Example' }]);
add(12, WED, 'instagram', 'Reel', 'tonne', 'measure', 'coop', 'Awareness', 'Turn the screen round', `
The simplest way to end an argument at the scale: turn the meter so that the farmer can read it.

Three readings, out loud, written down. That is the whole trick.`, 'Try it on your next buying day', 'pages/grain-analysers', '#FairTrade #GrainBuying #Reels', `Vertical, 20 seconds. The company must film this with a willing cooperative and get written consent from everyone shown.
0–5 s: clerk reads a meter, farmer cannot see it. Text: “Before”.
5–14 s: same scene, meter turned round, three readings called out.
14–20 s: both sign the sheet. Text: “After”.
If the scene is acted, say so in the caption.`, [{ k: 'reel', theme: 'orange', h: 'Turn the screen round', s: 'Three readings, out loud', art: 'meter' }]);
add(12, THU, 'facebook', 'Single image', 'tonne', 'value', 'coop', 'Education', 'About that 40% figure', `
You may have read that Africa loses 40% of its grain after harvest. We went and looked.

A World Bank report in 2011 put grain losses in Eastern and Southern Africa at about 13.5% of the value of production, or roughly US$1.6 billion a year.

40% can be true of one bad store in one bad year. It is not a regional average, and we do not use it to sell anything.

The real figure is quite bad enough.`, 'Read the article and its sources', 'pages/articles/where-grain-is-lost', '#PostHarvestLoss #FactCheck', '“40%” struck through with “13.5% of value” beneath. Source on image.', [{ k: 'strike', wrong: '40%', right: '13.5%', h: 'of the value of grain production, Eastern and Southern Africa.', src: S.bank }]);
add(12, FRI, 'email', 'Newsletter', 'tonne', 'measure', 'coop', 'Lead generation', 'Four rules for a fair intake bay', `
Subject: Four rules for a fair intake bay
Preview: None of them needs new equipment.

Hello,

Trust at a collection centre is built in the ten minutes after a trailer arrives. Four rules help:

1. Keep every farm’s grain separate until it has been tested.
2. Let the seller see the reading being taken.
3. Have an answer between yes and no, such as drying for a fee.
4. Record what went where, so that a problem can be traced.

Three of the four cost nothing. The other needs a dryer, and we can help you work out whether the volume justifies one.

Our example of a morning at a collection centre shows how the rules fit together.

Kolman Grains`, 'Read the example', 'pages/articles/collection-centre', '', 'Consented contacts only. The linked story is labelled as illustrative; keep that wording.', [{ k: 'banner', w: 1200, h2: 480, theme: 'green', h: 'Four rules for a fair intake bay', art: 'meter' }]);
/* Week 13 */
add(13, MON, 'linkedin', 'Single image', 'tonne', 'value', 'prog', 'Awareness', 'The greenest tonne is one you already grew', `
By the time grain reaches the store, the rain has fallen, the fertiliser has been spread and the fuel has been burned. If it spoils there, somebody has to spend all of that again.

So good storage belongs in climate plans as well as in food plans.

We try to stay honest about it. Dryers, liners and sensors have footprints too. Whether a system is a net gain depends on how much loss it prevents and how long it lasts, and we would sooner work that out for a real site than quote a number that sounds good.`, 'Read our approach', 'pages/sustainability', '#ClimateSmart #FoodLoss #Sustainability', 'Statement card. No environmental figure, because none has been measured.', [{ k: 'say', theme: 'green', h: 'The greenest tonne is one you already grew.', s: 'Keep it, and nobody has to grow it twice.' }]);
add(13, WED, 'instagram', 'Carousel', 'tonne', 'value', 'farm', 'Retention', 'The whole season on five slides', `
Thirteen weeks of grain care, folded up small enough for a pocket.

Save it now. You will want it at the next harvest.`, 'Save it for next harvest', 'pages/learn', '#GrainCare #Maize #PostHarvest', 'Season recap. Each slide must make sense by itself, because people will share single slides.', [{ k: 'cover', theme: 'green', h: 'The whole season on five slides', s: 'Save it for harvest', art: 'chain' }, { k: 'step', n: 1, h: 'Before harvest', s: 'Clean the store. Mend the roof. Check last year’s liners.' }, { k: 'step', n: 2, h: 'Harvest week', s: 'Bring it in on time. Get it off the soil.' }, { k: 'step', n: 3, h: 'Before bagging', s: 'Three readings. For maize, 13.5% or less.' }, { k: 'step', n: 4, h: 'Every month', s: 'Look, smell, feel. Use the damaged bag first.' }, { k: 'step', n: 5, h: 'When you sell', s: 'Open one bag at a time. Write the weight down.' }, { k: 'end', h: 'See you at harvest', s: 'All the guides are on our website.' }]);
add(13, THU, 'facebook', 'Question post', 'tonne', 'value', 'farm', 'Engagement', 'What should we explain next?', `
We have covered drying, testing, sealing and watching. Now it is your turn.

What would you like explained next?

A. Storing beans and other pulses
B. Keeping rats out without poison
C. Shelling without breaking kernels
D. Something else, tell us

The most requested one becomes our next guide.`, 'Vote with a letter', 'pages/contact', '#Farming #AskUs', 'Four lettered rows. Publish the result, whatever it is, and keep the promise to write the guide.', [{ k: 'list', letters: true, h: 'What should we explain next?', items: ['Storing beans and pulses', 'Rats, without poison', 'Shelling without breakage', 'Something else'] }]);
add(13, FRI, 'website', 'Announcement', 'tonne', 'value', 'coop', 'Enquiries', 'Plan before the next harvest', `
The quiet months are the right time to plan. Tell us what you expect to bring in, and we will help you decide what to put in place first.`, 'Start a plan', 'pages/contact', '', 'Wide banner. Runs until the next harvest campaign.', [{ k: 'banner', w: 1600, h2: 600, theme: 'orange', h: 'Plan before the next harvest', s: 'The quiet months are the right time.', art: 'chain' }]);

/* Reusable pieces that do not belong to one date. */
export const KIT = [
  { code: 'KIT-LAUNCH', name: 'Launch graphic', campaign: 'launch', platform: 'linkedin', format: 'Launch graphic 1200×628', slides: [{ k: 'banner', w: 1200, h2: 628, theme: 'green', h: 'Kolman Grains is online', s: 'Drying, testing, storage and monitoring, explained.', art: 'chain' }] },
  { code: 'KIT-LI-BANNER', name: 'LinkedIn page banner', campaign: 'launch', platform: 'linkedin', format: 'Page banner 1128×191', slides: [{ k: 'strip', w: 1128, h2: 191, theme: 'green', h: 'Dry it. Test it. Store it. Watch it.' }] },
  { code: 'KIT-FB-COVER', name: 'Facebook cover', campaign: 'launch', platform: 'facebook', format: 'Cover 1640×624', slides: [{ k: 'banner', w: 1640, h2: 624, theme: 'dark', h: 'Good grain, months after harvest', art: 'bag' }] },
  { code: 'KIT-YT-BANNER', name: 'YouTube channel banner', campaign: 'launch', platform: 'youtube', format: 'Channel banner 2560×1440', slides: [{ k: 'strip', w: 2560, h2: 1440, theme: 'green', h: 'Dry it. Test it. Store it. Watch it.' }] },
  { code: 'KIT-AVATAR', name: 'Profile picture', campaign: 'launch', platform: 'instagram', format: 'Profile picture 800×800', slides: [{ k: 'avatar', w: 800, h2: 800, theme: 'green' }] },
  { code: 'KIT-EMAIL', name: 'Email header', campaign: 'launch', platform: 'email', format: 'Email header 1200×300', slides: [{ k: 'strip', w: 1200, h2: 300, theme: 'tint', h: 'Notes on keeping grain' }] },
  ...[['STORAGE', 'Grain storage', 'Sealed bags, bulk bags and silo bags that keep insects and damp out.', 'bag', 'green'], ['MONITORING', 'Grain monitoring', 'Temperature, moisture and CO₂, read together.', 'co2', 'dark'], ['ANALYSERS', 'Grain analysers', 'Know the moisture before you store, buy or sell.', 'meter', 'orange'], ['DRYING', 'Grain drying', 'Sun, solar or heated air, matched to your busiest day.', 'sun', 'tint']].map(([c, n, s, art, theme]) => ({ code: `KIT-CARD-${c}`, name: `Product card: ${n}`, campaign: 'launch', platform: 'facebook', format: 'Product range card 1080×1080', slides: [{ k: 'card', w: 1080, h2: 1080, theme, h: n, s, art }] })),
  { code: 'KIT-BROCHURE', name: 'Company brochure', campaign: 'launch', platform: 'print', format: 'Brochure A4, 4 pages', slides: [{ k: 'brochure' }] }];
