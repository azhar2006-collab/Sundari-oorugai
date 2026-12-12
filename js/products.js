/* ==========================================================================
   Sundari Oorugai — Product Catalog, Nutrition, Pairings & Initial Reviews
   ========================================================================== */

window.SUNDARI_STORE = {
  config: {
    brandName: 'Sundari Oorugai',
    whatsappNumber: '919840012345',
    freeShippingThreshold: 450,
    shippingFee: 49,
    codFee: 25,
    coupons: {
      OORUGAI10: {
        code: 'OORUGAI10',
        type: 'percent',
        value: 10,
        minSubtotal: 0,
        label: '10% OFF applied'
      },
      FIRSTJAR: {
        code: 'FIRSTJAR',
        type: 'flat',
        value: 40,
        minSubtotal: 300,
        label: '₹40 OFF on ₹300+'
      }
    }
  },

  products: [
    {
      id: 'garlic-pickle',
      name: 'Garlic Pickle',
      tamilName: 'Poondu Oorugai',
      category: 'garlic',
      categoryLabel: 'Signature Spiced',
      badge: 'Best Seller',
      badgeTone: 'accent',
      spiceCategory: 'medium-hot',
      spiceLevel: 3.5,
      spiceLabel: 'Medium-Hot',
      image: 'assets/images/garlic-pickle.jpg',
      isCombo: false,
      shortDesc: 'Whole peeled country garlic cloves slow-cured in cold-pressed gingelly oil and Guntur chilli.',
      heroNote: 'Whole peeled garlic cloves slow-cured in nutty sesame oil & Guntur chilli.',
      tastingNotes: 'Deep, caramelized garlic warmth softened by sun-curing and balanced with roasted fenugreek and rich cold-pressed sesame oil. Each clove turns silky-tender with zero harsh raw bite.',
      ingredients: [
        'Whole Country Garlic Cloves',
        'Cold-Pressed Gingelly (Sesame) Oil',
        'Sun-Dried Guntur Red Chillies',
        'Mustard Seeds',
        'Roasted Fenugreek (Vendhayam)',
        'Crystal Sea Salt',
        'Asafoetida (Perungayam)',
        'Fresh Curry Leaves',
        'Turmeric Powder'
      ],
      storage: 'Shelf life: 12 months unopened. Keep in a cool, dry place. Always use a clean dry spoon and ensure a thin layer of sesame oil covers the cloves.',
      nutrition: [
        { label: 'Energy', value: '38 kcal' },
        { label: 'Healthy Fats', value: '3.2 g' },
        { label: 'Carbs', value: '1.8 g' },
        { label: 'Preservatives', value: '0%' }
      ],
      pairings: ['Steamed Rice & Ghee', 'Idli & Dosa', 'Curd Rice', 'Chapati'],
      variants: [
        { label: '150 g Jar', weightGrams: 150, price: 185, mrp: 220 },
        { label: '300 g (Pack of 2)', weightGrams: 300, price: 350, mrp: 440 }
      ]
    },
    {
      id: 'lemon-pickle',
      name: 'Lemon Pickle',
      tamilName: 'Elumichai Oorugai',
      category: 'citrus',
      categoryLabel: 'Tangy Classic',
      badge: 'Family Favorite',
      badgeTone: 'default',
      spiceCategory: 'tangy',
      spiceLevel: 2.5,
      spiceLabel: 'Tangy Medium',
      image: 'assets/images/lemon-pickle.jpg',
      isCombo: false,
      shortDesc: 'Sun-ripened yellow lemon wedges cured in sea salt until melt-in-the-mouth soft with bright spice.',
      heroNote: 'Sun-ripened yellow lemon wedges cured in sea salt & fragrant mustard oil tempering.',
      tastingNotes: 'Bright, appetizing citrus tang with tenderized lemon rinds that melt cleanly on the palate. Low bitterness, vibrant turmeric-chilli warmth, and refreshing aroma.',
      ingredients: [
        'Fresh Country Yellow Lemons',
        'Cold-Pressed Gingelly (Sesame) Oil',
        'Red Chilli Powder',
        'Cracked Black Mustard Seeds',
        'Turmeric Powder',
        'Roasted Fenugreek Seeds',
        'Crystal Sea Salt',
        'Asafoetida',
        'Curry Leaves'
      ],
      storage: 'Shelf life: 12 months unopened. Naturally preserved with lemon juice, sea salt, and sesame oil. Always use a dry spoon.',
      nutrition: [
        { label: 'Energy', value: '29 kcal' },
        { label: 'Healthy Fats', value: '2.1 g' },
        { label: 'Carbs', value: '2.2 g' },
        { label: 'Vinegar', value: '0%' }
      ],
      pairings: ['Curd Rice', 'Lemon Rice', 'Khichdi', 'Travel Tiffins'],
      variants: [
        { label: '150 g Jar', weightGrams: 150, price: 165, mrp: 195 },
        { label: '300 g (Pack of 2)', weightGrams: 300, price: 310, mrp: 390 }
      ]
    },
    {
      id: 'citron-pickle',
      name: 'Citron Pickle',
      tamilName: 'Narthangai Oorugai',
      category: 'citrus',
      categoryLabel: 'Heirloom Citrus',
      badge: '200 g Value Jar',
      badgeTone: 'gold',
      spiceCategory: 'bold',
      spiceLevel: 4,
      spiceLabel: 'Bold Spiced',
      image: 'assets/images/citron-pickle.jpg',
      isCombo: false,
      shortDesc: 'Fragrant South Indian citron (Narthangai) chunks steeped in roasted coriander-fenugreek masala.',
      heroNote: 'Fragrant heirloom citron chunks in roasted coriander, mustard & sun-dried chilli masala.',
      tastingNotes: 'Aromatic citrus zest meets deeply toasted spice complexity. Traditionally prized after heavy meals for its digestive warmth and rich, bold South Indian temple-kitchen character.',
      ingredients: [
        'Heirloom Green-Gold Citron (Narthangai)',
        'Cold-Pressed Gingelly (Sesame) Oil',
        'Sun-Dried Red Chillies',
        'Roasted Coriander Seeds',
        'Fenugreek & Mustard Seeds',
        'Asafoetida (Perungayam)',
        'Crystal Sea Salt',
        'Fresh Citrus & Curry Leaves'
      ],
      storage: 'Shelf life: 12 months unopened. Packed in a 200 g hexagonal glass jar. Keep lid tightly closed after serving with a dry spoon.',
      nutrition: [
        { label: 'Energy', value: '33 kcal' },
        { label: 'Healthy Fats', value: '2.4 g' },
        { label: 'Carbs', value: '2.4 g' },
        { label: 'Additives', value: '0%' }
      ],
      pairings: ['Thayir Sadam', 'Sambar Rice', 'Adai & Pongal', 'Festival Thali'],
      variants: [
        { label: '200 g Jar', weightGrams: 200, price: 210, mrp: 249 },
        { label: '400 g (Pack of 2)', weightGrams: 400, price: 395, mrp: 498 }
      ]
    },
    {
      id: 'heritage-trio',
      name: 'Heritage Trio Combo',
      tamilName: 'All 3 Jars Bundle',
      category: 'combo',
      categoryLabel: 'Value Bundle',
      badge: 'Save ₹65 + Free Ship',
      badgeTone: 'accent',
      spiceCategory: 'assorted',
      spiceLevel: 3.5,
      spiceLabel: 'Assorted Trio',
      image: 'assets/images/hero-banner.jpg',
      isCombo: true,
      shortDesc: 'Includes Garlic Pickle (150 g) + Lemon Pickle (150 g) + Citron Pickle (200 g). Total 500 g.',
      heroNote: 'All 3 hexagonal glass jars in one bundle.',
      tastingNotes: 'The complete Sundari Oorugai pantry trio — mild-tangy Lemon for daily tiffins, bold aromatic Citron for curd rice, and rich savory Garlic for hot steamed rice and dosas.',
      ingredients: [
        '1 × Garlic Pickle (150 g Hex Glass Jar)',
        '1 × Lemon Pickle (150 g Hex Glass Jar)',
        '1 × Citron Pickle (200 g Hex Glass Jar)',
        'Optional: Handcrafted Neem Wood Dry Spoon'
      ],
      storage: 'Every jar is individually induction-sealed and cushioned in recyclable kraft dividers. Unlocks Free Pan-India Delivery automatically.',
      nutrition: [
        { label: 'Total Net Wt', value: '500 g' },
        { label: 'Glass Jars', value: '3 Jars' },
        { label: 'Savings', value: '₹65 OFF' },
        { label: 'Delivery', value: 'FREE' }
      ],
      pairings: ['Complete Family Pantry', 'Housewarming Gift', 'Festive Hamper'],
      variants: [
        { label: 'Classic Trio (500 g)', weightGrams: 500, price: 495, mrp: 560 },
        { label: 'Gift Box + Neem Spoon', weightGrams: 500, price: 545, mrp: 610 }
      ]
    }
  ],

  mealPairings: {
    'curd-rice': {
      dishTitle: 'Creamy Curd Rice (Thayir Sadam)',
      recommendedId: 'citron-pickle',
      headline: 'Best Match: Citron Pickle (200 g)',
      description: 'Cool, creamy curd rice meets the bold, zesty peel of heirloom Narthangai cured in roasted coriander and asafoetida. One wedge transforms a simple bowl into comfort bliss.',
      altMatch: 'Prefer milder citrus? Lemon Pickle (150 g) is a close second!'
    },
    'idli-dosa': {
      dishTitle: 'Crisp Ghee Roast Dosa & Fluffy Idli',
      recommendedId: 'garlic-pickle',
      headline: 'Best Match: Garlic Pickle (150 g)',
      description: 'Spread a spoonful of our velvety Garlic Pickle oil and crushed cloves right onto hot dosa or alongside steamed idlis — savory, smoky, and deeply aromatic.',
      altMatch: 'Pairs wonderfully when mixed with a drop of warm gingelly oil.'
    },
    'ghee-rice': {
      dishTitle: 'Hot Steamed Rice & Clarified Ghee',
      recommendedId: 'garlic-pickle',
      headline: 'Best Match: Garlic Pickle (150 g)',
      description: 'When there is no time to cook elaborate sides, mash whole sun-cured garlic cloves and spiced sesame oil with steaming rice and ghee for an instant soulful meal.',
      altMatch: 'Try Heritage Trio Combo to alternate flavors every weekday!'
    },
    'paratha': {
      dishTitle: 'Stuffed Paratha, Roti & Moong Khichdi',
      recommendedId: 'lemon-pickle',
      headline: 'Best Match: Lemon Pickle (150 g)',
      description: 'Our melt-in-mouth yellow Lemon Pickle brings bright tanginess that cuts cleanly through buttery parathas, travel rotis, and comforting lentil khichdi.',
      altMatch: 'Zero leak glass jar makes office lunchboxes effortless.'
    }
  },

  initialReviews: [
    {
      id: 'rev-1',
      author: 'Lakshmi Narayanan',
      city: 'Chennai',
      jar: 'Garlic Pickle',
      rating: 5,
      quote: 'The garlic cloves are whole, soft, and soaked in real gingelly oil. Tastes just like the pickle my grandmother used to sun-cure on the terrace.'
    },
    {
      id: 'rev-2',
      author: 'Karthik Subramanian',
      city: 'Bengaluru',
      jar: 'Citron Pickle',
      rating: 5,
      quote: 'Authentic Narthangai oorugai without any artificial vinegar taste! One piece with curd rice after work is pure magic. Packaging arrived leak-free.'
    },
    {
      id: 'rev-3',
      author: 'Priya Venkatesh',
      city: 'Mumbai',
      jar: 'Lemon Pickle',
      rating: 5,
      quote: 'Not overly salty or bitter — the lemon peel is wonderfully tender and bright. My kids actually enjoy it with ghee dosa and lunchbox chapatis.'
    },
    {
      id: 'rev-4',
      author: 'Anand & Divya',
      city: 'Hyderabad',
      jar: 'Heritage Trio Combo',
      rating: 5,
      quote: 'Ordered the Trio Combo for our parents and immediately ordered a second set for ourselves. The hexagonal glass jars look premium on the dining table.'
    }
  ]
};
