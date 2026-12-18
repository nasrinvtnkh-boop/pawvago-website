/* Password-reset emails can land on the homepage (Supabase falls back to its Site URL when the
   reset page is not in the allowed redirect list). Before the main app signs the visitor in from
   that link, send it to the reset page, keeping the token so the new-password form opens. */
(() => {
  const h = location.hash || '', q = location.search || '';
  if (/[#&?]type=recovery(&|$)/.test(h) || /[?&]type=recovery(&|$)/.test(q)) {
    location.replace('/reset-password.html' + q + h);
  }
})();
