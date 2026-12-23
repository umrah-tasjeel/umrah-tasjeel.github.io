// رابط خادم Apps Script (ينتهي بـ /exec)
window.API_URL = 'https://script.google.com/macros/s/AKfycbz6FBzwiieLBI1MxfNE8h_gT0iRshUCzZo3NhNjFfLL0eiZxhBJDagotDSo5xwnb_5U/exec';

// الأحياء التي تظهر في نموذج التسجيل
window.DISTRICTS = [
  'الدار البيضاء', 'العزيزية', 'المنصورة', 'الشفا', 'بدر', 'المروة', 'أحد', 'عكاظ',
  'الحزم', 'طيبة', 'المصانع', 'الخالدية', 'منفوحة', 'اليمامة', 'السويدي', 'العريجاء'
];

// عنوان الحملة وشروطها، تظهر في أول صفحة من رابط التسجيل
window.CAMPAIGN = {
  title: 'عمرة شعبان ورمضان',
  note: 'اقرأ الشروط، ثم اضغط التالي وسجّل بياناتك',
  minAge: 15,
  terms: ['العمر 15 سنة فأكثر']
};
