/* المنتجات والأسعار والتوصيل تأتي من لوحة الإدارة. هنا فقط عنوان قاعدة البيانات ورقم التواصل.
   The publishable key is meant for browsers; access is enforced by the database rules. */
window.SITE = {
  url: "https://vetztnahbfvdhhivsqxg.supabase.co",
  key: "sb_publishable_rlxouTf1rGbNgt8TxJ2c_A_Yk7FBplu",
  whatsapp: "972525243100",
  phoneText: "052-524-3100",
  shops: false,  // shop sign-up and sign-in. false = "soon" with a WhatsApp button
  google: false, // turn on after Google is set up in Supabase (see אפיון)
  legal: { draft: true, name: "", id: "", address: "", email: "", accessName: "", accessPhone: "", date: "2026-12-25" } // trial: an empty detail is left out of info.html. Fill in before opening to customers
};
