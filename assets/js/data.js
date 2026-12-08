/* ============================================================
   Tawazon Life v2.0 — Core Wellness Data (Bilingual AR / EN)
   Meal Plans • Home Workouts • Skincare • Body • Hygiene • Dental • Scanner
   ============================================================ */
(function (global) {
  const MEAL_PLANS = {
    balanced: {
      name: { ar: 'نظام متوازن يومي (~2000 سعرة)', en: 'Balanced Daily Plan (~2000 kcal)' },
      days: [
        { day: { ar: 'السبت', en: 'Saturday' }, b: { ar: 'شوفان بالحليب والموز + قهوة سعودية', en: 'Oatmeal with Milk & Banana + Saudi Coffee' }, l: { ar: 'كبسة دجاج منزوعة الجلد + سلطة دقوس', en: 'Skinless Chicken Kabsa + Fresh Dakkous' }, d: { ar: 'سلطة تونة بالأفوكادو والحمص', en: 'Avocado & Chickpea Tuna Salad' }, s: { ar: 'زبادي يوناني بالتوت + 3 تمرات', en: 'Greek Yogurt Berry Parfait + 3 Dates' } },
        { day: { ar: 'الأحد', en: 'Sunday' }, b: { ar: 'فول مدمس بالزيت الحار وعيش بلدي', en: 'Egyptian Foul Medames + Baladi Bread' }, l: { ar: 'ملوخية بالفراخ المشوية + أرز قليل', en: 'Molokhia with Grilled Chicken + Light Rice' }, d: { ar: 'شوربة عدس أصفر + سلطة خضراء', en: 'Yellow Lentil Soup + Green Salad' }, s: { ar: 'عصير ليمون بالنعناع + مكسرات نيئة', en: 'Lemon Mint Cooler + Raw Nuts' } },
        { day: { ar: 'الاثنين', en: 'Monday' }, b: { ar: 'عجة البيض بالسبانخ والجبن القريش', en: 'Spinach & Cottage Cheese Omelette' }, l: { ar: 'جريش نجدي باللبن الرائب + دجاج مشوي', en: 'Najdi Jareesh + Grilled Chicken' }, d: { ar: 'حواوشي دجاج صحي مشوي بالفرن', en: 'Healthy Oven Chicken Hawawshi' }, s: { ar: 'سموذي التوت والشوفان', en: 'Berry & Oat Smoothie' } },
        { day: { ar: 'الثلاثاء', en: 'Tuesday' }, b: { ar: 'مصابيب بر بالعسل + لبن رائب', en: 'Whole-Wheat Masabeeb + Cultured Laban' }, l: { ar: 'صدر دجاج مشوي مع كينوا وخضار', en: 'Grilled Chicken with Quinoa & Veggies' }, d: { ar: 'سلمون مشوي بالليمون والبطاطا', en: 'Lemon Herb Salmon & Sweet Potato' }, s: { ar: 'عصير برتقال وجزر طبيعي', en: 'Natural Orange & Carrot Juice' } },
        { day: { ar: 'الأربعاء', en: 'Wednesday' }, b: { ar: 'شكشوكة سعودية بالكمون وخبز بر', en: 'Saudi Shakshuka + Whole-Wheat Bread' }, l: { ar: 'طاجن بامية باللحمة قليلة الدهن + سلطة', en: 'Lean Beef Okra Tagine + Salad' }, d: { ar: 'بيتزا خضار صحية بعجينة الشوفان', en: 'Healthy Oat-Crust Veggie Pizza' }, s: { ar: 'كرات الطاقة بالتمر والشوفان (2)', en: 'Date & Oat Energy Balls (2)' } },
        { day: { ar: 'الخميس', en: 'Thursday' }, b: { ar: 'مناقيش زعتر وجبنة + خيار وطماطم', en: 'Zaatar & Cheese Manakish + Veggies' }, l: { ar: 'قرصان سعودي بالخضار واللحم', en: 'Saudi Qursan with Veggies & Meat' }, d: { ar: 'بصارة مصرية + سلطة جرجير', en: 'Egyptian Bessara + Arugula Salad' }, s: { ar: 'عصير بطيخ منعش', en: 'Fresh Watermelon Juice' } },
        { day: { ar: 'الجمعة', en: 'Friday' }, b: { ar: 'تميس بر وفول بالخلطة السعودية', en: 'Whole-Wheat Tamees & Saudi Foul' }, l: { ar: 'كفتة الحاتي المشوية + سلطة بلدي + أرز', en: 'Grilled Kofta El-Haty + Baladi Salad' }, d: { ar: 'فطيرة سبانخ وجبنة بالفرن + كركديه', en: 'Baked Spinach Pie + Iced Hibiscus' }, s: { ar: 'تشيز كيك صحي بالزبادي اليوناني', en: 'Healthy Greek Yogurt Cheesecake' } }
      ]
    },
    fatloss: {
      name: { ar: 'نظام إنقاص الوزن الصحي (~1550 سعرة)', en: 'Healthy Fat Loss Plan (~1550 kcal)' },
      days: [
        { day: { ar: 'السبت', en: 'Saturday' }, b: { ar: 'عجة بياض البيض بالسبانخ والجبن القريش', en: 'Spinach & Cottage Cheese Omelette' }, l: { ar: 'صدر دجاج مشوي مع كينوا وخضار', en: 'Grilled Chicken with Quinoa & Veggies' }, d: { ar: 'سلطة تونة بالأفوكادو', en: 'Avocado Tuna Salad' }, s: { ar: 'شاي أخضر + ثمرة فاكهة', en: 'Green Tea + 1 Fresh Fruit' } },
        { day: { ar: 'الأحد', en: 'Sunday' }, b: { ar: 'فول مدمس بالليمون والكمون + نصف رغيف بلدي', en: 'Foul Medames + 1/2 Baladi Bread' }, l: { ar: 'مسقعة مشوية بالفرن + سلطة خضراء', en: 'Oven-Baked Moussaka + Green Salad' }, d: { ar: 'شوربة عدس أصفر + خيار وزبادي', en: 'Yellow Lentil Soup + Yogurt' }, s: { ar: 'عصير ليمون بالنعناع بدون سكر', en: 'Sugar-Free Lemon Mint Cooler' } },
        { day: { ar: 'الاثنين', en: 'Monday' }, b: { ar: 'زبادي يوناني بالتوت وبذور الشيا', en: 'Greek Yogurt with Berries & Chia' }, l: { ar: 'كفتة الحاتي المشوية + طبق سلطة كبير', en: 'Grilled Kofta + Large Salad' }, d: { ar: 'كبدة إسكندراني خفيفة + جرجير', en: 'Light Alexandrian Liver + Arugula' }, s: { ar: 'قهوة سعودية + 2 تمرة', en: 'Saudi Coffee + 2 Dates' } },
        { day: { ar: 'الثلاثاء', en: 'Tuesday' }, b: { ar: 'شكشوكة سعودية بدون خبز زائد', en: 'Saudi Shakshuka (Light Bread)' }, l: { ar: 'جريش نجدي خفيف + صدر دجاج مشوي', en: 'Light Najdi Jareesh + Grilled Chicken' }, d: { ar: 'حواوشي دجاج صحي بالفرن', en: 'Healthy Oven Chicken Hawawshi' }, s: { ar: 'عصير بطيخ طبيعي', en: 'Fresh Watermelon Juice' } },
        { day: { ar: 'الأربعاء', en: 'Wednesday' }, b: { ar: 'شوفان بالماء والحليب والقرفة', en: 'Cinnamon Oatmeal Bowl' }, l: { ar: 'ملوخية بالفراخ بدون جلد + 4 ملاعق أرز', en: 'Molokhia + Skinless Chicken + 4 tbsp Rice' }, d: { ar: 'بيتزا خضار صحية بعجينة الشوفان', en: 'Healthy Oat-Crust Veggie Pizza' }, s: { ar: 'كركديه بارد بدون سكر', en: 'Unsweetened Iced Hibiscus' } },
        { day: { ar: 'الخميس', en: 'Thursday' }, b: { ar: '2 بيضة مسلوقة + جبن قريش وخيار', en: '2 Boiled Eggs + Cottage Cheese & Cucumber' }, l: { ar: 'سلمون مشوي بالليمون وخضار سوتيه', en: 'Lemon Grilled Salmon & Steamed Veggies' }, d: { ar: 'بصارة مصرية + سلطة طماطم', en: 'Egyptian Bessara + Tomato Salad' }, s: { ar: 'زبادي طبيعي بالقرفة', en: 'Plain Yogurt with Cinnamon' } },
        { day: { ar: 'الجمعة', en: 'Friday' }, b: { ar: 'طعمية بالفرن (3 أقراص) + سلطة', en: 'Oven-Baked Taameya (3) + Salad' }, l: { ar: 'مرقوق سعودي بالخضار ولحم قليل الدهن', en: 'Saudi Marqooq with Veggies & Lean Meat' }, d: { ar: 'فطيرة سبانخ وجبنة خفيفة', en: 'Light Baked Spinach Pie' }, s: { ar: 'عصير برتقال وجزر طبيعي', en: 'Fresh Orange & Carrot Juice' } }
      ]
    },
    muscle: {
      name: { ar: 'نظام بناء العضل والرياضيين (~2550 سعرة)', en: 'Athletic Muscle Gain Plan (~2550 kcal)' },
      days: [
        { day: { ar: 'السبت', en: 'Saturday' }, b: { ar: 'شوفان بالموز واللبن + عجة 3 بيضات', en: 'Oatmeal Banana Bowl + 3-Egg Omelette' }, l: { ar: 'كبسة دجاج + سلطة + زبادي', en: 'Chicken Kabsa + Salad + Yogurt' }, d: { ar: 'سلمون مشوي مع بطاطا حلوة', en: 'Grilled Salmon & Sweet Potato' }, s: { ar: 'عصير أفوكادو بالعسل والمكسرات', en: 'Avocado Honey & Nut Shake' } },
        { day: { ar: 'الأحد', en: 'Sunday' }, b: { ar: 'تميس بر وفول + 2 بيضة مسلوقة', en: 'Whole-Wheat Tamees & Foul + 2 Eggs' }, l: { ar: 'كفتة الحاتي المشوية + أرز بسمتي + سلطة', en: 'Grilled Kofta + Basmati Rice + Salad' }, d: { ar: 'حواوشي دجاج صحي + سموذي توت وشوفان', en: 'Chicken Hawawshi + Berry Oat Smoothie' }, s: { ar: 'كرات الطاقة بالتمر والشوفان (3)', en: 'Date & Oat Energy Balls (3)' } },
        { day: { ar: 'الاثنين', en: 'Monday' }, b: { ar: 'معصوب بر بالموز والعسل (قشطة خفيفة)', en: 'Light Whole-Wheat Masoub' }, l: { ar: 'حمام محشي فريك + ملوخية', en: 'Freekeh-Stuffed Pigeon + Molokhia' }, d: { ar: 'صدر دجاج مشوي مع كينوا وخضار', en: 'Grilled Chicken & Quinoa Bowl' }, s: { ar: 'زبادي يوناني بالمكسرات والعسل', en: 'Greek Yogurt with Nuts & Honey' } },
        { day: { ar: 'الثلاثاء', en: 'Tuesday' }, b: { ar: 'شكشوكة سعودية (4 بيضات) + خبز بر', en: '4-Egg Saudi Shakshuka + Whole-Wheat' }, l: { ar: 'مندي دجاج بالفرن + سلطة دقوس', en: 'Oven Chicken Mandi + Dakkous' }, d: { ar: 'سلطة تونة بالأفوكادو + عيش بلدي', en: 'Avocado Tuna Salad + Baladi Bread' }, s: { ar: 'عصير مانجو طبيعي + لوز نيء', en: 'Natural Mango Juice + Raw Almonds' } },
        { day: { ar: 'الأربعاء', en: 'Wednesday' }, b: { ar: 'مصابيب بر بالعسل + كوب حليب', en: 'Whole-Wheat Masabeeb + Milk' }, l: { ar: 'طاجن بامية باللحمة + أرز بالشعرية', en: 'Beef Okra Tagine + Rice' }, d: { ar: 'بيتزا دجاج باربكيو منزلية', en: 'Homemade BBQ Chicken Pizza' }, s: { ar: 'سموذي التوت والشوفان والبروتين', en: 'Berry Oat Protein Smoothie' } },
        { day: { ar: 'الخميس', en: 'Thursday' }, b: { ar: 'فول مدمس بالطحينة + جبن قريش وبيض', en: 'Foul Medames + Cottage Cheese & Eggs' }, l: { ar: 'قرصان سعودي باللحم والخضار', en: 'Saudi Qursan with Meat & Veggies' }, d: { ar: 'كبدة إسكندراني + بطاطا مشوية', en: 'Alexandrian Liver + Roasted Potato' }, s: { ar: 'عصير أفوكادو بالمكسرات', en: 'Avocado Nut Shake' } },
        { day: { ar: 'الجمعة', en: 'Friday' }, b: { ar: 'عريكة بالتمر والبر + 2 بيضة', en: 'Date Areeka + 2 Boiled Eggs' }, l: { ar: 'كبسة لحم قليلة الدهن + سلطة خضراء', en: 'Lean Lamb Kabsa + Green Salad' }, d: { ar: 'فطيرة دجاج ومشروم منزلية', en: 'Homemade Chicken Mushroom Pie' }, s: { ar: 'تشيز كيك صحي بالزبادي اليوناني', en: 'Healthy Greek Yogurt Cheesecake' } }
      ]
    }
  };

  const WORKOUTS = [
    {
      id: 'w1',
      name: { ar: 'تنشيط الصباح وحرق الدهون (بدون معدات)', en: 'Morning Fat-Burn Activation (No Equipment)' },
      level: { ar: 'مبتدئ / متوسط', en: 'Beginner / Intermediate' },
      durationSec: 420,
      caloriesBurn: 110,
      exercises: [
        { ar: 'قفز الحبل الوهمي أو الجري في المكان — 60 ثانية', en: 'High Knees or Jump-Rope Motion — 60 sec' },
        { ar: 'تمرين القرفصاء (Squats) بظهر مستقيم — 15 عدة', en: 'Bodyweight Squats (straight back) — 15 reps' },
        { ar: 'تمرين الضغط (Push-ups) أو على الركبتين — 12 عدة', en: 'Push-ups (standard or knee) — 12 reps' },
        { ar: 'تمرين البلانك (Plank) لشد البطن والظهر — 45 ثانية', en: 'Core Plank Hold — 45 sec' },
        { ar: 'تمرين تسلق الجبال (Mountain Climbers) — 40 ثانية', en: 'Mountain Climbers — 40 sec' }
      ]
    },
    {
      id: 'w2',
      name: { ar: 'تقوية الجسم بالكامل والعضلات في المنزل', en: 'Full-Body Home Strength Circuit' },
      level: { ar: 'متوسط', en: 'Intermediate' },
      durationSec: 600,
      caloriesBurn: 165,
      exercises: [
        { ar: 'اندفاع أمامي للأرجل (Lunges) — 12 عدة لكل رجل', en: 'Forward Lunges — 12 reps per leg' },
        { ar: 'ضغط واسع للصدر والكتفين — 15 عدة', en: 'Wide Push-ups — 15 reps' },
        { ar: 'جسر الأرداف وأسفل الظهر (Glute Bridge) — 20 عدة', en: 'Glute Bridges — 20 reps' },
        { ar: 'تمرين السوبرمان لتقوية الظهر — 15 عدة', en: 'Superman Back Extensions — 15 reps' },
        { ar: 'بلانك جانبي لكل جهة — 30 ثانية', en: 'Side Plank Hold — 30 sec each side' }
      ]
    },
    {
      id: 'w3',
      name: { ar: 'تمارين الإطالة وفك تيبّس الرقبة والظهر', en: 'Full-Body Mobility, Neck & Back Stretching' },
      level: { ar: 'جميع المستويات', en: 'All Levels' },
      durationSec: 360,
      caloriesBurn: 55,
      exercises: [
        { ar: 'إطالة الرقبة يميناً ويساراً برفق — 40 ثانية', en: 'Gentle Neck Side Tilts — 40 sec' },
        { ar: 'تمرين القطة والجمل لمرونة العمود الفقري — 60 ثانية', en: 'Cat-Cow Spine Mobility — 60 sec' },
        { ar: 'وضعية الطفل لإراحة أسفل الظهر — 60 ثانية', en: 'Child’s Pose Lower-Back Release — 60 sec' },
        { ar: 'إطالة عضلات الفخذ الخلفية والسمانة — 60 ثانية', en: 'Hamstring & Calf Stretch — 60 sec' },
        { ar: 'تنفس عميق (شهيق 4 ثوانٍ، زفير 6 ثوانٍ) — 60 ثانية', en: 'Deep Calm Breathing (4s in, 6s out) — 60 sec' }
      ]
    },
    {
      id: 'w4',
      name: { ar: 'تحدي الكارديو واللياقة السريع (HIIT)', en: 'Quick Home HIIT Cardio Booster' },
      level: { ar: 'متقدم / متوسط', en: 'Intermediate / Advanced' },
      durationSec: 480,
      caloriesBurn: 180,
      exercises: [
        { ar: 'قفز النجمة (Jumping Jacks) — 45 ثانية', en: 'Jumping Jacks — 45 sec' },
        { ar: 'سكوات سريع متوازن — 45 ثانية', en: 'Tempo Squats — 45 sec' },
        { ar: 'بيربيز مخفف (Step-Back Burpees) — 40 ثانية', en: 'Low-Impact Step Burpees — 40 sec' },
        { ar: 'دراجة البطن (Bicycle Crunches) — 45 ثانية', en: 'Bicycle Crunches — 45 sec' },
        { ar: 'تهدئة بالمشي في المكان وشرب الماء — 60 ثانية', en: 'Cool-Down Walk & Hydrate — 60 sec' }
      ]
    }
  ];

  const SKINCARE_ROUTINES = {
    oily: {
      label: { ar: 'البشرة الدهنية', en: 'Oily Skin' },
      am: [
        { id: 'sk_o_am1', ar: 'غسول رغوي لطيف خالٍ من الزيوت (ساليسيليك أو نياسيناميد)', en: 'Gentle foaming oil-free cleanser (salicylic or niacinamide)' },
        { id: 'sk_o_am2', ar: 'تونر موازن للمسام بدون كحول قاسٍ', en: 'Alcohol-free pore-balancing toner' },
        { id: 'sk_o_am3', ar: 'مرطب جل خفيف مائي (Oil-Free Gel)', en: 'Lightweight oil-free water-gel moisturizer' },
        { id: 'sk_o_am4', ar: 'واقي شمس بلمسة جافة (SPF 50+ Dry Touch)', en: 'Matte dry-touch sunscreen (SPF 50+)' }
      ],
      pm: [
        { id: 'sk_o_pm1', ar: 'تنظيف عميق لإزالة واقي الشمس والدهون الزائدة', en: 'Thorough evening cleanse to remove SPF and sebum' },
        { id: 'sk_o_pm2', ar: 'سيروم نياسيناميد 5% لتنظيم الإفرازات الدهنية', en: '5% Niacinamide serum to balance oil production' },
        { id: 'sk_o_pm3', ar: 'مرطب جل ليلي خفيف لا يسد المسام', en: 'Non-comedogenic lightweight night gel' }
      ]
    },
    dry: {
      label: { ar: 'البشرة الجافة', en: 'Dry Skin' },
      am: [
        { id: 'sk_d_am1', ar: 'غسول كريمي مرطب بدون سلفات', en: 'Sulfate-free hydrating cream cleanser' },
        { id: 'sk_d_am2', ar: 'سيروم هيالورونيك أسيد على بشرة رطبة', en: 'Hyaluronic acid serum on damp skin' },
        { id: 'sk_d_am3', ar: 'كريم مرطب غني بالسيراميد والبانثينول', en: 'Ceramide & panthenol rich moisturizer' },
        { id: 'sk_d_am4', ar: 'واقي شمس مرطب SPF 50+', en: 'Moisturizing sunscreen SPF 50+' }
      ],
      pm: [
        { id: 'sk_d_pm1', ar: 'تنظيف لطيف بماء فاتر (تجنب الماء الساخن)', en: 'Gentle lukewarm cleanse (avoid hot water)' },
        { id: 'sk_d_pm2', ar: 'سيروم ترطيب + كريم ليلي غني لإصلاح حاجز البشرة', en: 'Hydrating serum + barrier-repair night cream' },
        { id: 'sk_d_pm3', ar: 'مرطب شفاه طبيعي قبل النوم', en: 'Nourishing lip balm before bed' }
      ]
    },
    combination: {
      label: { ar: 'البشرة المختلطة', en: 'Combination Skin' },
      am: [
        { id: 'sk_c_am1', ar: 'غسول جل لطيف متوازن لـ T-Zone والخدين', en: 'Balanced gentle gel cleanser for T-zone & cheeks' },
        { id: 'sk_c_am2', ar: 'سيروم فيتامين C للنضارة وحماية البشرة', en: 'Vitamin C serum for glow & antioxidant protection' },
        { id: 'sk_c_am3', ar: 'مرطب لوشن خفيف متوازن', en: 'Balanced lightweight lotion moisturizer' },
        { id: 'sk_c_am4', ar: 'واقي شمس خفيف سريع الامتصاص SPF 50+', en: 'Fast-absorbing light sunscreen SPF 50+' }
      ],
      pm: [
        { id: 'sk_c_pm1', ar: 'غسول لطيف مساءً لإزالة الأتربة وواقي الشمس', en: 'Gentle evening cleanse to remove dust and SPF' },
        { id: 'sk_c_pm2', ar: 'نياسيناميد أو مقشر لطيف مرتين أسبوعياً', en: 'Niacinamide or gentle exfoliant 2x/week' },
        { id: 'sk_c_pm3', ar: 'مرطب متوازن + كريم خفيف لمحيط العين', en: 'Balanced moisturizer + light eye cream' }
      ]
    },
    sensitive: {
      label: { ar: 'البشرة الحساسة', en: 'Sensitive Skin' },
      am: [
        { id: 'sk_s_am1', ar: 'غسول طبي خالٍ تماماً من العطور والكحول', en: 'Fragrance-free, alcohol-free soothing cleanser' },
        { id: 'sk_s_am2', ar: 'مرطب مهدّئ بالسيكا (Centella) والبانثينول', en: 'Soothing Centella & panthenol moisturizer' },
        { id: 'sk_s_am3', ar: 'واقي شمس معدني لطيف (Zinc Oxide SPF 50)', en: 'Gentle mineral sunscreen (Zinc Oxide SPF 50)' }
      ],
      pm: [
        { id: 'sk_s_pm1', ar: 'تنظيف لطيف بماء بارد أو فاتر دون فرك', en: 'Gentle cool/lukewarm wash without scrubbing' },
        { id: 'sk_s_pm2', ar: 'كريم مهدئ ومجدد لحاجز البشرة فقط', en: 'Calming barrier-repair cream only' }
      ]
    }
  };

  const BODYCARE_ITEMS = [
    { id: 'bc1', period: 'am', ar: 'ترطيب الجسم خلال 3 دقائق بعد الاستحمام لحبس الرطوبة', en: 'Moisturize within 3 minutes after showering to lock in hydration' },
    { id: 'bc2', period: 'am', ar: 'تطبيق واقي شمس على اليدين والرقبة والمناطق المكشوفة', en: 'Apply sunscreen to hands, neck, and exposed areas' },
    { id: 'bc3', period: 'am', ar: 'شرب 8 أكواب ماء يومياً لمرونة ونضارة الجلد من الداخل', en: 'Drink 8+ cups of water daily for skin elasticity' },
    { id: 'bc4', period: 'pm', ar: 'ترطيب الكوعين والركبتين والقدمين بكريم يوريا أو زبدة الشيا', en: 'Nourish elbows, knees, and heels with shea butter or urea cream' },
    { id: 'bc5', period: 'pm', ar: 'تدليك اليدين والأظافر بزيت لوز أو كريم مرطب قبل النوم', en: 'Massage hands and cuticles with moisturizer before sleep' },
    { id: 'bc6', period: 'weekly', ar: 'تقشير لطيف للجسم مرة إلى مرتين أسبوعياً (قهوة أو سكر وزيت زيتون)', en: 'Gentle body exfoliation 1–2x/week (sugar/coffee & olive oil)' },
    { id: 'bc7', period: 'weekly', ar: 'حمام دافئ مريح للعضلات مع العناية بالأظافر وتقليمها', en: 'Relaxing warm bath and neat nail care' }
  ];

  const HYGIENE_ITEMS = [
    { id: 'hy1', period: 'am', ar: 'استحمام صباحي منعش بماء فاتر وغسول لطيف متوازن الحموضة', en: 'Refreshing morning shower with lukewarm water & pH-balanced wash' },
    { id: 'hy2', period: 'am', ar: 'تجفيف الجسم جيداً خاصة بين الأصابع وثنايا الجلد', en: 'Dry skin thoroughly, especially between toes and folds' },
    { id: 'hy3', period: 'am', ar: 'استخدام مزيل عرق لطيف خالٍ من الكحول على بشرة نظيفة وجافة', en: 'Apply alcohol-free deodorant to clean, dry skin' },
    { id: 'hy4', period: 'am', ar: 'ارتداء ملابس قطنية نظيفة تسمح بتنفس الجلد', en: 'Wear clean breathable cotton clothes' },
    { id: 'hy5', period: 'pm', ar: 'غسل اليدين بالماء والصابون 20 ثانية قبل الأكل وبعد العودة للمنزل', en: 'Wash hands for 20 seconds before meals and after returning home' },
    { id: 'hy6', period: 'pm', ar: 'استحمام مسائي خفيف بعد التمارين لإزالة العرق ومنع الحبوب', en: 'Quick post-workout evening shower to clear sweat and prevent breakouts' },
    { id: 'hy7', period: 'weekly', ar: 'تغيير غطاء الوسادة والمناشف بانتظام (مرتين أسبوعياً)', en: 'Change pillowcases and bath towels regularly (twice weekly)' }
  ];

  const DENTAL_ITEMS = [
    { id: 'dn1', period: 'am', ar: 'تفريش الأسنان صباحاً لمدة دقيقتين كاملتين بفرشاة ناعمة ومعجون بالفلورايد', en: 'Brush for a full 2 minutes in the morning with soft bristles & fluoride paste' },
    { id: 'dn2', period: 'am', ar: 'تنظيف اللسان برفق لإزالة البكتيريا ومنع رائحة الفم', en: 'Gently clean the tongue to remove bacteria and keep breath fresh' },
    { id: 'dn3', period: 'am', ar: 'المضمضة بالماء بعد القهوة أو العصائر الحمضية لحماية المينا', en: 'Rinse with water after coffee or acidic drinks to protect enamel' },
    { id: 'dn4', period: 'pm', ar: 'استخدام خيط الأسنان الطبي مساءً لتنظيف ما بين الأسنان', en: 'Floss every evening to clean between teeth' },
    { id: 'dn5', period: 'pm', ar: 'تفريش مسائي لمدة دقيقتين قبل النوم مباشرة (الأهم على الإطلاق)', en: 'Full 2-minute bedtime brushing (the most important brush of the day)' },
    { id: 'dn6', period: 'pm', ar: 'غسول فم لطيف خالٍ من الكحول (انتظر 30 دقيقة بعد التفريش)', en: 'Alcohol-free mouthwash (wait 30 mins after brushing)' },
    { id: 'dn7', period: 'weekly', ar: 'تغيير فرشاة الأسنان كل 3 أشهر وزيارة طبيب الأسنان كل 6 أشهر', en: 'Replace toothbrush every 3 months and schedule dental checkups every 6 months' }
  ];

  const SCANNER_FOOD_PRESETS = [
    { id: 'sf1', ar: 'طبق كبسة دجاج سعودية', en: 'Saudi Chicken Kabsa Plate', cal: 620, pro: 38, carb: 68, fat: 20, verdict: 'moderate' },
    { id: 'sf2', ar: 'طبق كشري مصري متوسط', en: 'Medium Egyptian Koshary', cal: 580, pro: 19, carb: 98, fat: 12, verdict: 'moderate' },
    { id: 'sf3', ar: 'صدر دجاج مشوي مع سلطة وأرز', en: 'Grilled Chicken with Salad & Rice', cal: 460, pro: 44, carb: 42, fat: 11, verdict: 'beneficial' },
    { id: 'sf4', ar: 'شريحتان بيتزا مارجريتا', en: '2 Slices Margherita Pizza', cal: 480, pro: 20, carb: 62, fat: 16, verdict: 'moderate' },
    { id: 'sf5', ar: 'رغيف حواوشي بلدي', en: 'Baladi Beef Hawawshi', cal: 520, pro: 30, carb: 44, fat: 24, verdict: 'moderate' },
    { id: 'sf6', ar: 'طبق فول مدمس + عيش بلدي', en: 'Foul Medames + Baladi Bread', cal: 330, pro: 17, carb: 42, fat: 11, verdict: 'beneficial' },
    { id: 'sf7', ar: 'علبة مشروب غازي + شيبس', en: 'Soda Can + Potato Chips', cal: 440, pro: 4, carb: 66, fat: 18, verdict: 'harmful' },
    { id: 'sf8', ar: 'قطعة كنافة أو بسبوسة', en: 'Kunafa or Basbousa Piece', cal: 370, pro: 6, carb: 53, fat: 15, verdict: 'harmful' },
    { id: 'sf9', ar: 'كوب شوفان بالموز والحليب', en: 'Oatmeal Banana Milk Bowl', cal: 340, pro: 14, carb: 52, fat: 8, verdict: 'beneficial' },
    { id: 'sf10', ar: 'كوب عصير مانجو أو برتقال طبيعي', en: 'Fresh Natural Mango/Orange Juice', cal: 130, pro: 2, carb: 31, fat: 0, verdict: 'beneficial' }
  ];

  const FRIDGE_QUICK_ITEMS = [
    { ar: 'دجاج', en: 'Chicken' }, { ar: 'لحم', en: 'Meat' }, { ar: 'بيض', en: 'Eggs' },
    { ar: 'شوفان', en: 'Oats' }, { ar: 'أرز', en: 'Rice' }, { ar: 'فول', en: 'Fava Beans' },
    { ar: 'عدس', en: 'Lentils' }, { ar: 'طماطم', en: 'Tomatoes' }, { ar: 'سبانخ', en: 'Spinach' },
    { ar: 'باذنجان', en: 'Eggplant' }, { ar: 'ملوخية', en: 'Molokhia' }, { ar: 'بامية', en: 'Okra' },
    { ar: 'دقيق', en: 'Flour' }, { ar: 'جبنة', en: 'Cheese' }, { ar: 'زبادي', en: 'Yogurt' },
    { ar: 'تمر', en: 'Dates' }, { ar: 'موز', en: 'Banana' }, { ar: 'مانجو', en: 'Mango' },
    { ar: 'ليمون', en: 'Lemon' }, { ar: 'تونة', en: 'Tuna' }, { ar: 'سلمون', en: 'Salmon' }
  ];

  global.TawazonData = {
    MEAL_PLANS,
    WORKOUTS,
    SKINCARE_ROUTINES,
    BODYCARE_ITEMS,
    HYGIENE_ITEMS,
    DENTAL_ITEMS,
    SCANNER_FOOD_PRESETS,
    FRIDGE_QUICK_ITEMS
  };
})(window);
