/* Password-reset page logic, kept external so the page works under a strict Content-Security-Policy. */
(()=>{const c=window.PAWVAGO_CONFIG||{},note=document.querySelector("#notice");
  const client=window.supabase?.createClient(c.SUPABASE_URL,c.SUPABASE_ANON_KEY,
    {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  if(!client){note.textContent="Account service temporarily unavailable.";return}
  const email=document.querySelector("#emailForm"),password=document.querySelector("#newPassForm");
  const initial=location.hash.includes("type=recovery")||location.search.includes("type=recovery");
  const recovery=()=>{email.hidden=true;password.hidden=false;note.textContent="Choose a new password for your PawVago account."};
  if(initial)recovery();
  // An expired or already-used email link comes back with an error in the address instead of a session.
  const failed=/error_code=|error=access_denied/.test(location.hash+location.search);
  if(failed&&!initial)note.textContent="This reset link has expired or was already used. Enter your email to get a new one.";
  client.auth.onAuthStateChange((event,session)=>{if(event==="PASSWORD_RECOVERY"&&session)recovery()});
  // Show / hide each password field, and say live whether the two match.
  document.querySelectorAll("[data-eye]").forEach(b=>b.addEventListener("click",()=>{
    const input=document.getElementById(b.dataset.eye),show=input.type==="password";
    input.type=show?"text":"password";b.textContent=show?"Hide":"Show";
    b.setAttribute("aria-pressed",String(show));b.setAttribute("aria-label",show?"Hide password":"Show password");
  }));
  const first=document.querySelector("#newpass"),second=document.querySelector("#confirm"),match=document.querySelector("#matchNote");
  const checkMatch=()=>{
    if(!second.value){match.textContent="";match.className="help";return}
    const same=first.value===second.value;
    match.textContent=same?"✓ The passwords match.":"✗ The passwords do not match yet.";
    match.className="help "+(same?"ok":"bad");
  };
  first.addEventListener("input",checkMatch);second.addEventListener("input",checkMatch);
  email.addEventListener("submit",async(event)=>{event.preventDefault();
    const button=email.querySelector("button");button.disabled=true;note.textContent="Sending…";
    try{const{error}=await client.auth.resetPasswordForEmail(document.querySelector("#email").value.trim(),
      {redirectTo:"https://www.pawvago.com/reset-password.html"});if(error)throw error;
      note.textContent="If this address has an account, a password-reset email will arrive. Check your inbox and spam folder."}
    catch{note.textContent="Unable to request a reset at this moment. Please try again."}finally{button.disabled=false}
  });
  password.addEventListener("submit",async(event)=>{event.preventDefault();
    const a=document.querySelector("#newpass").value,b=document.querySelector("#confirm").value;
    if(a!==b){note.textContent="The two passwords do not match.";return}
    if(a.length<8){note.textContent="Use at least eight characters.";return}
    const button=password.querySelector("button");button.disabled=true;note.textContent="Updating…";
    try{const{error}=await client.auth.updateUser({password:a});if(error)throw error;
      note.textContent="Your password was updated. You can now log in on the PawVago website and app.";
      password.hidden=true;const go=document.querySelector("#loginLink");go.hidden=false;go.focus();await client.auth.signOut();
    }catch{note.textContent="Reset session expired or invalid. Request a fresh reset email.";button.disabled=false}
  });
})();
