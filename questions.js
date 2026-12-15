// Meal options, receipt categories and check-in questions.
const TYPES=['Breakfast','Lunch','Dinner','Snack','Drink'];
const SRCS=['Cooked at home','Leftovers','Takeaway','Delivery','Cafeteria or café','Restaurant'];
const FEEL=['Great','Fine','Too full','Still hungry','Bloated or unwell'];
const KINDS=['Grocery run','Online order'];
const CATS=['Produce','Meat and fish','Dairy','Bakery','Grains and pasta','Spices and sauces','Frozen','Snacks','Drinks','Ready meals','Household','Other'];
const AG={k:'scale',lo:'Strongly disagree',hi:'Strongly agree'};
const IMP={k:'scale',lo:'Not important',hi:'Very important'};
const FREQ=['Not at all','1 to 2 days','3 to 4 days','5 to 6 days','Every day'];
const LIKE=['Love it','Fine','Dislike','Never tried'];
const ffq={id:'ffq',title:'What you ate this past week',src:'Short food frequency questionnaire, the method used in diet studies to estimate usual intake.',why:'Shows your real diet balance, which the plans will build on.',
 lead:'In the past 7 days, on how many days did you eat…',items:[
 ['veg','Vegetables (not potatoes)'],['fruit','Fruit'],['pulses','Lentils, beans or chickpeas (dal, chana, rajma)'],['chicken','Chicken or turkey'],['redmeat','Red meat (beef, lamb, pork)'],['fish','Fish or seafood'],['eggs','Eggs'],['dairy','Milk, yoghurt, cheese or paneer'],['wholegrain','Wholegrain bread, brown rice or wholewheat pasta'],['refined','White bread, white rice or regular pasta'],['sweets','Sweets, cakes or biscuits'],['sugary','Sugary drinks or sweetened chai'],['fried','Fried food or fast food'],['nuts','Nuts or seeds']].map(([id,t])=>({id,t,k:'choice',o:FREQ}))};
const MODS={
 motives:{title:'What matters when you choose food',src:'Based on the Food Choice Questionnaire (Steptoe, Pollard and Wardle, 1995), which measures the nine main motives behind food choice.',why:'Sets how much the app weighs speed, cost, taste and health when it ranks meals for you.',
  lead:'It is important to me that the food I eat on a typical day…',items:[
  ['fcq_conv1','is quick and easy to prepare'],['fcq_conv2','can be bought close to home or work'],['fcq_price1','is not expensive'],['fcq_price2','is good value for money'],['fcq_sens1','tastes and smells good'],['fcq_health1','keeps me healthy'],['fcq_health2','is high in protein'],['fcq_weight','helps me control my weight'],['fcq_mood','helps me cope with stress or cheers me up'],['fcq_nat','contains natural ingredients, without additives'],['fcq_fam','is what I usually eat'],['fcq_eth','is ethically or sustainably produced']].map(([id,t])=>({id,t,...IMP}))},
 aebq:{title:'How you eat',src:'Based on the Adult Eating Behaviour Questionnaire (Hunot and others, 2016), which measures appetite traits such as hunger, fullness and emotional eating.',why:'Tells the app about portion sizes, snack timing and what to suggest on stressful days.',
  lead:'How much do you agree?',items:[
  ['ae_hunger','I often feel so hungry that I have to eat something right away'],['ae_resp','If I see or smell food I like, I want to eat it even if I just ate'],['ae_eoe','I eat more when I am stressed, annoyed or anxious'],['ae_eue','I eat less when I am upset or worried'],['ae_enjoy','I look forward to mealtimes'],['ae_sat','I get full up easily'],['ae_slow','I am often the last to finish a meal'],['ae_fuss','I often decide I do not like a food before I have tried it'],['ae_skip','I often skip meals without meaning to'],['ae_late','I eat most of my food late in the day']].map(([id,t])=>({id,t,...AG}))},
 variety:{title:'Trying new food',src:'Based on the Food Neophobia Scale (Pliner and Hobden, 1992), which measures how open people are to unfamiliar food.',why:'Decides how often the app suggests something new versus your proven favourites.',
  lead:'How much do you agree?',items:[
  ['fn_new','I am constantly trying new and different foods'],['fn_ethnic','I like food from different countries'],['fn_party','At a gathering, I will try a new food'],['fn_dont','I do not trust new foods'],['fn_picky','I am very particular about the foods I eat'],['fn_same','I am happy eating the same few meals every week'],['fn_recipe','I would follow a new recipe if it took under 30 minutes']].map(([id,t])=>({id,t,...AG}))},
 likesA:{title:'Ingredients: proteins and staples',src:'Ingredient preference rating, as used in food acceptance research.',why:'The app only suggests dishes built from things you will actually eat.',
  lead:'How do you feel about…',items:[
  ['l_chicken','Chicken'],['l_paneer','Paneer'],['l_eggs','Eggs'],['l_lentils','Lentils and dal'],['l_chickpeas','Chickpeas'],['l_rajma','Kidney beans'],['l_tofu','Tofu'],['l_salmon','Salmon'],['l_whitefish','White fish'],['l_prawns','Prawns'],['l_beef','Beef'],['l_lamb','Lamb'],['l_rice','Rice'],['l_pasta','Pasta'],['l_roti','Roti or flatbread'],['l_potato','Potatoes'],['l_quinoa','Quinoa or couscous'],['l_yoghurt','Yoghurt or curd'],['l_lfmilk','Lactose-free milk']].map(([id,t])=>({id,t,k:'choice',o:LIKE}))},
 likesB:{title:'Ingredients: vegetables and flavours',src:'Ingredient preference rating, as used in food acceptance research.',why:'Lets the app swap in vegetables and flavours you like.',
  lead:'How do you feel about…',items:[
  ['l_spinach','Spinach'],['l_broccoli','Broccoli'],['l_cauli','Cauliflower'],['l_aubergine','Aubergine'],['l_mushroom','Mushrooms'],['l_peppers','Peppers'],['l_courgette','Courgette'],['l_okra','Okra'],['l_peas','Peas'],['l_carrot','Carrots'],['l_salad','Salad leaves'],['l_tomato','Tomato-based sauces'],['l_cream','Creamy sauces'],['l_coconut','Coconut-based curries'],['l_chilli','Very spicy food'],['l_coriander','Fresh coriander'],['l_garlic','Lots of garlic'],['l_cheese','Melted cheese']].map(([id,t])=>({id,t,k:'choice',o:LIKE}))},
 cooking:{title:'Cooking and planning',src:'Based on cooking-skills and meal-planning measures used in public health research (for example Lavelle and others, 2017).',why:'Matches suggestions to your real skills, time and kitchen.',items:[
  {id:'ck_skill',t:'How confident are you cooking a main meal from raw ingredients?',k:'scale',lo:'Not at all',hi:'Very'},
  {id:'ck_chicken',t:'How confident are you cooking chicken safely and well?',k:'scale',lo:'Not at all',hi:'Very'},
  {id:'ck_time',t:'On a cooking day, how long can you spend cooking?',k:'choice',o:['Under 30 min','30 to 60 min','1 to 2 hours','Over 2 hours']},
  {id:'ck_week',t:'On a non-cooking day, how long can you spend on food?',k:'choice',o:['Nothing','Under 10 min','10 to 20 min','20 to 30 min']},
  {id:'ck_batch',t:'Would you cook big batches to eat over several days?',k:'choice',o:['Yes, happily','Sometimes','No']},
  {id:'ck_box',t:'Would you take a packed lunch to work?',k:'choice',o:['Yes','If it was quick','No']},
  {id:'ck_kit',t:'Which equipment do you have? For example oven, rice cooker, air fryer, pressure cooker, blender',k:'text'},
  {id:'ck_space',t:'How much fridge and freezer space is yours?',k:'choice',o:['Very little','A shelf','Plenty']},
  {id:'ck_plan',t:'How often do you plan meals before shopping?',k:'scale',lo:'Never',hi:'Always'},
  {id:'ck_list',t:'How often do you shop with a list?',k:'scale',lo:'Never',hi:'Always'},
  {id:'ck_dishes',t:'Which dishes can you already cook well?',k:'text'}]},
 budget:{title:'Shopping and budget',src:'Based on food shopping and food security questions used in household surveys.',why:'Sets a realistic budget and tells the app which items must never be cut.',items:[
  {id:'bd_worry',t:'In the past month, how often did you worry about the cost of food?',k:'scale',lo:'Never',hi:'Very often'},
  {id:'bd_target',t:'What monthly grocery budget would feel comfortable?',k:'text'},
  {id:'bd_where',t:'Where do you usually shop?',k:'text'},
  {id:'bd_online',t:'How often do you order groceries or meals online?',k:'choice',o:['Never','Monthly','Weekly','Several times a week']},
  {id:'bd_offers',t:'How much do offers and discounts change what you buy?',k:'scale',lo:'Not at all',hi:'A lot'},
  {id:'bd_brand',t:'Items where you will only buy a certain brand',k:'text'},
  {id:'bd_never',t:'Items you never want cut from the shopping, whatever the budget',k:'text'},
  {id:'bd_waste',t:'How much food do you throw away in a typical week?',k:'choice',o:['Almost none','A little','Quite a lot']},
  {id:'bd_split',t:'How is food shared or split in the household?',k:'choice',o:['Each buys their own','Some shared staples','Mostly shared']}]},
 ffq};
const ORIG=[
 {id:'crave',t:'What did you crave most in the last few days?',k:'text'},
 {id:'skip',t:'Which meal did you skip most often, and why?',k:'text'},
 {id:'energy',t:'How much energy did you have for cooking after work?',k:'scale',lo:'None',hi:'Lots'},
 {id:'dislike',t:'Anything you ate recently that you would rather not have again?',k:'text'},
 {id:'happy',t:'How happy were you with what you ate overall?',k:'scale',lo:'Not at all',hi:'Very'},
 {id:'time',t:'On a normal weeknight, how many minutes would you happily spend cooking?',k:'choice',o:['Under 15','15 to 30','30 to 45','Over 45']},
 {id:'try',t:'A dish or cuisine you would like to cook more at home?',k:'text'},
 {id:'dairy',t:'Did dairy bother you at all this week?',k:'choice',o:['Not at all','A little','Quite a bit']},
 {id:'breakfast',t:'What would make breakfast easier for you?',k:'text'},
 {id:'money',t:'How did you feel about food spending these days?',k:'scale',lo:'Worried',hi:'Relaxed'},
 {id:'outside',t:'Why did you last eat out or order in instead of cooking?',k:'choice',o:['No time','Too tired','Nothing at home','Craving it','Social plan']},
 {id:'protein',t:'How often did a meal have a good protein source (chicken, eggs, lentils, paneer, fish)?',k:'scale',lo:'Rarely',hi:'Every meal'},
 {id:'share',t:'Which dish did the whole household enjoy recently?',k:'text'},
 {id:'hungry',t:'When in the day were you hungriest without food at hand?',k:'choice',o:['Morning','Midday','Afternoon','Late evening']},
 {id:'veg',t:'How many portions of vegetables or fruit on a typical day?',k:'choice',o:['0 to 1','2 to 3','4 to 5','More than 5']},
 {id:'water',t:'How much water did you drink on a typical day?',k:'choice',o:['Under 1 litre','1 to 2 litres','Over 2 litres']},
 {id:'chai',t:'How many cups of tea or coffee a day?',k:'choice',o:['0 to 1','2 to 3','4 or more']},
 {id:'sweet',t:'How often did you have something sweet?',k:'choice',o:['Rarely','Once a day','Several times a day']},
 {id:'lateeat',t:'How late did you usually eat dinner?',k:'choice',o:['Before 19:00','19:00 to 20:30','20:30 to 22:00','After 22:00']},
 {id:'gymfood',t:'On gym days, did you eat before or after training?',k:'choice',o:['Before','After','Both','Neither','No gym']},
 {id:'spice',t:'How spicy do you like your food right now?',k:'scale',lo:'Mild',hi:'Very hot'},
 {id:'mood',t:'Did stress or mood change what you ate?',k:'choice',o:['Not really','Ate more','Ate less','Ate worse']},
 {id:'waste',t:'Did any food go off or get thrown away? What was it?',k:'text'},
 {id:'shopwish',t:'Anything you wished was in the kitchen but was not?',k:'text'},
 {id:'learn',t:'A dish you would like to learn to cook, e.g. a chicken recipe?',k:'text'},
 {id:'leftover',t:'How do you feel about eating the same dish two days in a row?',k:'choice',o:['Happy to','Once is fine','Rather not']},
 {id:'mealprep',t:'Would you cook a big batch on a cooking day to cover other days?',k:'choice',o:['Yes','Maybe','No']},
 {id:'lunchwish',t:'What would make it easier to have a proper lunch at work?',k:'text'},
 {id:'cookshare',t:'Who in the household cooked this week, and what?',k:'text'},
 {id:'full',t:'How often did you feel hungry again within two hours of eating?',k:'scale',lo:'Never',hi:'Always'},
 {id:'treat',t:'Your favourite food or meal from the last few days?',k:'text'},
 {id:'cost',t:'Which recent purchase felt too expensive for what it was?',k:'text'},
 {id:'brand',t:'Any brand or store you always prefer for certain items?',k:'text'},
 {id:'health',t:'Is there a health goal you have in mind for food right now?',k:'choice',o:['Lose weight','Gain muscle','More energy','Digest better','None']},
 {id:'other',t:'Anything else about food this week?',k:'text'}];
MODS.habits1={title:'Your food habits, part 1',src:'Getting-to-know-you questions about your everyday eating.',why:'Gives the app a first picture of your routine.',items:ORIG.slice(0,12)};
MODS.habits2={title:'Your food habits, part 2',src:'Getting-to-know-you questions about your everyday eating.',why:'Gives the app a first picture of your routine.',items:ORIG.slice(12,24)};
MODS.habits3={title:'Your food habits, part 3',src:'Getting-to-know-you questions about your everyday eating.',why:'Gives the app a first picture of your routine.',items:ORIG.slice(24)};
const PULSE_IDS=['crave','energy','happy','money','mood'];
['habits1','habits2','habits3'].forEach(k=>MODS[k].items=MODS[k].items.filter(q=>!PULSE_IDS.includes(q.id)));
const PULSE=[
 {id:'p_energy',t:'Since the last check-in, how much energy did you have for cooking?',k:'scale',lo:'None',hi:'Lots'},
 {id:'p_happy',t:'How happy were you with what you ate?',k:'scale',lo:'Not at all',hi:'Very'},
 {id:'p_crave',t:'What did you crave most?',k:'text'},
 {id:'p_mood',t:'Did stress or mood change what you ate?',k:'choice',o:['Not really','Ate more','Ate less','Ate worse']},
 {id:'p_money',t:'How did you feel about food spending?',k:'scale',lo:'Worried',hi:'Relaxed'}];
const ORDER=['habits1','habits2','habits3','motives','likesA','ffq','aebq','cooking','likesB','ffq','variety','budget','ffq','motives','likesA','likesB'];

