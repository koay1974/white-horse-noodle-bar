/* White Horse & Noodle Bar — customer account module
 * Firebase Authentication (email/password + mandatory email verification)
 * Reuses the existing Firebase Realtime Database project.
 */
(function (w, d) {
  'use strict';
  var auth = null, db = null, user = null, initialized = false, authReady = null, anonymousPending = null;
  var observedMemberUid = null;
  var mode = 'login', bookingQuery = null, bookingListener = null;
  var noticeQuery = null, noticeListener = null, noticeUid = null;
  function stopBookingNotice(){if(noticeQuery&&noticeListener)noticeQuery.off('value',noticeListener);noticeQuery=null;noticeListener=null;noticeUid=null;var el=d.getElementById('bookingStatusNotice');if(el){el.hidden=true;el.textContent='';}}
  function stopBookings(){if(bookingQuery && bookingListener)bookingQuery.off('value',bookingListener);bookingQuery=null;bookingListener=null;}
  function configured() { return !!(w.FB_CONFIG && FB_CONFIG.apiKey && FB_CONFIG.authDomain && FB_CONFIG.databaseURL && FB_CONFIG.projectId && w.firebase); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function initFirebase() {
    if (!configured()) return false;
    if (initialized) return true;
    if (!w.firebase.apps.length) w.firebase.initializeApp(w.FB_CONFIG);
    auth = w.firebase.auth(); db = w.firebase.database(); initialized = true;
    authReady = new Promise(function(resolve,reject) {
      var unsubscribe = auth.onAuthStateChanged(function(u){resolve(u);if(unsubscribe)unsubscribe();},reject);
    });
    auth.onAuthStateChanged(function(u) {
      var nextUid = u && !u.isAnonymous ? u.uid : null;
      if(observedMemberUid && nextUid !== observedMemberUid){
        stopBookings();
        // The ordering UI must discard any data belonging to the old account.
        w.dispatchEvent(new Event('customer-account-changed'));
      }
      observedMemberUid = nextUid;
      user = u; updateButton(); syncBookingNotice();
    });
    return true;
  }
  function ensureUI() {
    var existingButton = d.getElementById('accountBtn');
    if (!existingButton) {
      var actions = d.querySelector('.topbar-actions');
      if (actions) {
        existingButton = d.createElement('button'); existingButton.type='button'; existingButton.id='accountBtn'; existingButton.className='btn btn-ghost'; existingButton.textContent='My Account';
        actions.insertBefore(existingButton, actions.firstChild);
      }
    }
    if (existingButton && !existingButton.getAttribute('data-account-bound')) { existingButton.setAttribute('data-account-bound','1'); existingButton.addEventListener('click', open); }
    if (d.getElementById('customerAccountLayer')) return;
    var host = d.createElement('div'); host.id='customerAccountLayer'; host.innerHTML = '<div class="customer-auth-backdrop" id="customerAuthBackdrop"><section class="customer-auth-card" role="dialog" aria-modal="true" aria-labelledby="customerAuthTitle"><button type="button" class="customer-auth-close" id="customerAuthClose" aria-label="Close">×</button><div id="customerAuthContent"></div></section></div>';
    d.body.appendChild(host);
    d.getElementById('customerAuthClose').onclick = close;
    d.getElementById('customerAuthBackdrop').addEventListener('click',function(e){if(e.target.id==='customerAuthBackdrop')close();});
  }
  function updateButton() {
    var b=d.getElementById('accountBtn'); if (!b) return;
    b.textContent = isVerified() ? 'My Account' : 'Sign in';
  }
  function show(html) { stopBookings(); ensureUI(); d.getElementById('customerAuthContent').innerHTML=html; d.getElementById('customerAuthBackdrop').classList.add('show'); }
  function close(){stopBookings();var x=d.getElementById('customerAuthBackdrop');if(x)x.classList.remove('show');}
  function message(s, bad){var el=d.getElementById('customerAuthMessage');if(el){el.textContent=s;el.className='customer-auth-message'+(bad?' error':'');}}
  // Use Firebase-hosted verification; do not send a local/file continue URL.
  function refreshVerified(u){return u.reload().then(function(){user=auth.currentUser;if(user && user.emailVerified){return user.getIdToken(true).then(function(){updateButton();syncBookingNotice();return db.ref('customers/'+user.uid).once('value');}).then(function(snap){if(!snap.exists()){return db.ref('customers/'+user.uid).set({uid:user.uid,email:user.email,name:user.displayName||'',createdAt:w.firebase.database.ServerValue.TIMESTAMP});}}).then(function(){return true;});}return false;});}
  function open() {
    if (!configured()) { show('<h2 id="customerAuthTitle">Customer account</h2><p class="customer-auth-message error">Account service is not configured yet. The restaurant owner must add the Firebase Web App settings in js/config.js and enable Email/Password sign-in.</p>'); return; }
    initFirebase();
    user=auth.currentUser;
    if (isVerified()) { refreshVerified(user).then(function(ok){if(ok)accountScreen();else verifyScreen();}).catch(function(e){show('<h2>Account unavailable</h2><p>'+esc(friendly(e))+'</p><button id="caSignOut">Sign out</button>');d.getElementById('caSignOut').onclick=function(){auth.signOut().then(loginScreen);};}); return; }
    if (user && !user.isAnonymous && user.email && !user.emailVerified) { verifyScreen(); return; }
    loginScreen();
  }
  function loginScreen(){mode='login';show('<h2 id="customerAuthTitle">Welcome back</h2><p>Sign in for table bookings, order history and saved details. You can order food without an account.</p><form id="customerAuthForm"><label>Email<input id="caEmail" type="email" autocomplete="email" required></label><label>Password<input id="caPassword" type="password" autocomplete="current-password" minlength="6" required></label><button class="btn btn-primary" type="submit">Sign in</button><p class="customer-auth-links"><button type="button" id="caRegister">Create account</button> · <button type="button" id="caForgot">Forgot password?</button></p><p id="customerAuthMessage" class="customer-auth-message" aria-live="polite"></p></form>');
    d.getElementById('caRegister').onclick=registerScreen;
    d.getElementById('caForgot').onclick=function(){var email=d.getElementById('caEmail').value.trim();if(!email){message('Enter your email address first.',true);return;}auth.sendPasswordResetEmail(email).then(function(){message('Password reset email sent.');}).catch(function(e){message(friendly(e),true);});};
    d.getElementById('customerAuthForm').onsubmit=function(e){e.preventDefault();var email=d.getElementById('caEmail').value.trim(), pass=d.getElementById('caPassword').value;auth.signInWithEmailAndPassword(email,pass).then(function(c){user=c.user;return refreshVerified(c.user);}).then(function(verified){if(verified){accountScreen();}else{verifyScreen();}}).catch(function(e){message(friendly(e),true);});};
  }
  function registerScreen(){mode='register';show('<h2 id="customerAuthTitle">Create your account</h2><p>Create an account and verify your email to book a table and access your order history. Food orders do not require an account.</p><form id="customerAuthForm"><label>Full name<input id="caName" type="text" autocomplete="name" required maxlength="100"></label><label>Email<input id="caEmail" type="email" autocomplete="email" required></label><label>Password<input id="caPassword" type="password" autocomplete="new-password" minlength="8" required></label><label>Confirm password<input id="caConfirm" type="password" autocomplete="new-password" minlength="8" required></label><button class="btn btn-primary" type="submit">Create account</button><p class="customer-auth-links"><button type="button" id="caBack">Already have an account? Sign in</button></p><p id="customerAuthMessage" class="customer-auth-message" aria-live="polite"></p></form>');
    d.getElementById('caBack').onclick=loginScreen;
    d.getElementById('customerAuthForm').onsubmit=function(e){e.preventDefault();var name=d.getElementById('caName').value.trim(),email=d.getElementById('caEmail').value.trim(),p=d.getElementById('caPassword').value,pc=d.getElementById('caConfirm').value;if(p!==pc){message('Passwords do not match.',true);return;}(auth.currentUser&&auth.currentUser.isAnonymous?auth.currentUser.linkWithCredential(w.firebase.auth.EmailAuthProvider.credential(email,p)):auth.createUserWithEmailAndPassword(email,p)).then(function(c){user=c.user;return c.user.updateProfile({displayName:name}).then(function(){return c.user.sendEmailVerification();}).then(function(){verifyScreen();message('Verification email sent. Please check your inbox.');}).catch(function(err){verifyScreen();message('Account created, but email delivery failed. Tap Resend verification email to retry. '+friendly(err),true);});}).catch(function(e){message(friendly(e),true);});};
  }
  function verifyScreen(){show('<h2 id="customerAuthTitle">Verify your email</h2><p>Please verify <strong>'+esc(user&&user.email)+'</strong>.</p><p>Open that email and click the verification link. Then return here and press the button below.</p><button class="btn btn-primary" id="caCheck">I have verified my email</button><p class="customer-auth-links"><button type="button" id="caResend">Resend verification email</button> · <button type="button" id="caSignOut">Use another account</button></p><p id="customerAuthMessage" class="customer-auth-message" aria-live="polite"></p>');
    d.getElementById('caCheck').onclick=function(){refreshVerified(user).then(function(verified){if(verified){message('Email verified successfully.');accountScreen();}else message('Email is not verified yet. Please click the link in your inbox.',true);}).catch(function(e){message(friendly(e),true);});};
    d.getElementById('caResend').onclick=function(){user.sendEmailVerification().then(function(){message('A new verification email has been sent.');}).catch(function(e){message(friendly(e),true);});};
    d.getElementById('caSignOut').onclick=function(){auth.signOut().then(loginScreen);};
  }
  function accountScreen(){if(!isVerified()){open();return;}var name=esc(user.displayName||user.email);show('<h2 id="customerAuthTitle">My Account</h2><p>Welcome, <strong>'+name+'</strong></p><div class="customer-account-links"><button type="button" id="caProfile">My Profile</button><button type="button" id="caOrders">My Orders</button><button type="button" id="caAddresses">My Addresses</button><button type="button" id="caBookings">My Bookings</button></div><p id="customerAuthMessage" class="customer-auth-message" aria-live="polite">Signed in as '+esc(user.email)+'</p><button class="btn btn-ghost" id="caSignOut">Sign out</button>');
    d.getElementById('caProfile').onclick=function(){profileScreen();};
    d.getElementById('caOrders').onclick=function(){db.ref('orders').orderByChild('customerUid').equalTo(user.uid).once('value').then(function(s){var a=[];s.forEach(function(c){a.push(c.val());});a.sort(function(x,y){return (y.ts||0)-(x.ts||0);});show('<h2 id="customerAuthTitle">My Orders</h2>'+(a.length?a.map(function(o){return '<article class="customer-order"><b>'+esc(o.ref||'Order')+'</b><span>'+new Date(o.ts||0).toLocaleString()+'</span><span>£'+Number(o.total||0).toFixed(2)+'</span><small>'+esc(o.status||'Received')+'</small></article>';}).join(''):'<p>No orders found yet.</p>')+'<p><button type="button" id="caBackAccount">Back to account</button></p>');d.getElementById('caBackAccount').onclick=accountScreen;}).catch(function(e){show('<h2>My Orders</h2><p class="customer-auth-message error">Unable to load orders. '+esc(friendly(e))+'</p><button id="caBackAccount">Back</button>');d.getElementById('caBackAccount').onclick=accountScreen;});};
    d.getElementById('caBookings').onclick=bookingsScreen;
    d.getElementById('caAddresses').onclick=function(){profileScreen(true);};
    d.getElementById('caSignOut').onclick=function(){auth.signOut().then(function(){user=null;close();updateButton();});};
  }
  // Watch only the signed-in, verified customer's reservations even outside My Bookings.
  function syncBookingNotice(){
    if(!db||!isVerified()){stopBookingNotice();return;}
    var uid=auth.currentUser.uid;
    if(noticeUid===uid)return;
    stopBookingNotice();noticeUid=uid;
    var host=d.getElementById('bookingStatusNotice');
    if(!host){host=d.createElement('section');host.id='bookingStatusNotice';host.setAttribute('aria-live','polite');host.setAttribute('aria-atomic','true');host.style.cssText='margin:12px auto;padding:12px 16px;max-width:960px;border:1px solid #9bb8a6;border-radius:10px;background:#f3fbf5;color:#173d26;text-align:center;box-sizing:border-box;';host.hidden=true;var header=d.getElementById('topbar');if(header&&header.parentNode)header.parentNode.insertBefore(host,header.nextSibling);else d.body.insertBefore(host,d.body.firstChild);}
    noticeQuery=db.ref('reservations').orderByChild('customerUid').equalTo(uid);
    noticeListener=function(snap){
      if(!auth.currentUser||auth.currentUser.uid!==uid||!isVerified())return;
      var recent=[];var today=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());var parts={};today.forEach(function(p){parts[p.type]=p.value;});var cutoff=new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day)-7*86400000).toISOString().slice(0,10);
      snap.forEach(function(c){var b=c.val();if(b&&b.customerUid===uid&&(b.status==='pending'||String(b.date||'')>=cutoff))recent.push(b);});
      recent.sort(function(a,b){return String(a.date||'').localeCompare(String(b.date||''))||String(a.time||'').localeCompare(String(b.time||''));});
      host.textContent='';
      if(!recent.length){host.hidden=true;return;}
      var heading=d.createElement('strong');heading.textContent='Your table bookings';host.appendChild(heading);
      recent.slice(0,5).forEach(function(b){var line=d.createElement('div');var status=b.status==='confirmed'?'✓ Confirmed — your table is booked':b.status==='declined'?'Declined — please contact us':'Pending — awaiting confirmation';line.textContent=status+' · '+String(b.date||'')+' at '+String(b.time||'')+' (UK) · '+String(b.partySize||'')+' guests';line.style.marginTop='6px';host.appendChild(line);});
      var link=d.createElement('button');link.type='button';link.className='btn btn-ghost';link.textContent='View all bookings';link.style.marginTop='8px';link.onclick=bookingsScreen;host.appendChild(link);host.hidden=false;
    };
    noticeQuery.on('value',noticeListener,function(){if(noticeUid===uid){host.hidden=true;host.textContent='';stopBookingNotice();}});
  }
  function bookingsScreen(){
    if(!requireVerified())return;
    show('<h2 id="customerAuthTitle">My Bookings</h2><p>Restaurant confirmation updates automatically here.</p><div id="caBookingsList" aria-live="polite">Loading…</div><p><button type="button" id="caBackAccount">Back to account</button></p>');
    d.getElementById('caBackAccount').onclick=accountScreen;
    var target=d.getElementById('caBookingsList');
    bookingQuery=db.ref('reservations').orderByChild('customerUid').equalTo(auth.currentUser.uid);
    bookingListener=function(snap){
      var a=[];snap.forEach(function(c){a.push(c.val());});a.sort(function(x,y){return (y.ts||0)-(x.ts||0);});
      target.innerHTML=a.length?a.map(function(b){
        var st=b.status==='confirmed'?'confirmed':b.status==='declined'?'declined':'pending';
        var label=st==='confirmed'?'Confirmed — your table is booked':st==='declined'?'Declined — please contact the restaurant':'Awaiting restaurant confirmation';
        return '<article class="customer-order"><b>'+esc(b.ref)+'</b><span>'+esc(b.date)+' at '+esc(b.time)+' (UK time)</span><span>'+esc(b.partySize)+' guests</span><small class="booking-status '+st+'">'+label+'</small></article>';
      }).join(''):'<p>No bookings yet.</p>';
    };
    bookingQuery.on('value',bookingListener,function(e){target.textContent='Unable to load bookings. Please try again or contact the restaurant.';});
  }
  function profileScreen(addressOnly){db.ref('customers/'+user.uid).once('value').then(function(s){var p=s.val()||{};show('<h2 id="customerAuthTitle">'+(addressOnly?'My Addresses':'My Profile')+'</h2><form id="caProfileForm"><label>Full name<input id="caName" required maxlength="100" value="'+esc(p.name||user.displayName||'')+'"></label><label>Phone number<input id="caPhone" type="tel" autocomplete="tel" value="'+esc(p.phone||'')+'"></label><label>Saved address<input id="caAddress" value="'+esc(p.address||'')+'"></label><label>Postcode<input id="caPostcode" value="'+esc(p.postcode||'')+'"></label><button class="btn btn-primary" type="submit">Save details</button><p id="customerAuthMessage" class="customer-auth-message" aria-live="polite"></p><button type="button" id="caBackAccount">Back to account</button></form>');d.getElementById('caBackAccount').onclick=accountScreen;d.getElementById('caProfileForm').onsubmit=function(e){e.preventDefault();var v={uid:user.uid,name:d.getElementById('caName').value.trim(),email:user.email,phone:d.getElementById('caPhone').value.trim(),address:d.getElementById('caAddress').value.trim(),postcode:d.getElementById('caPostcode').value.trim(),updatedAt:w.firebase.database.ServerValue.TIMESTAMP};db.ref('customers/'+user.uid).update(v).then(function(){user.updateProfile({displayName:v.name});message('Your details have been saved.');}).catch(function(e){message(friendly(e),true);});};}).catch(function(e){show('<h2>My Profile</h2><p class="customer-auth-message error">'+esc(friendly(e))+'</p>');});}
  function friendly(e){var c=e&&e.code;var map={'auth/email-already-in-use':'This email is already registered.','auth/invalid-email':'Please enter a valid email address.','auth/weak-password':'Please use a stronger password (at least 8 characters).','auth/user-not-found':'No account was found for this email.','auth/wrong-password':'Incorrect email or password.','auth/invalid-credential':'Incorrect email or password.','auth/too-many-requests':'Too many attempts. Please try again later.'};return map[c]||((e&&e.message)||'Something went wrong.');}
  function isVerified(){return !!(auth&&auth.currentUser&&!auth.currentUser.isAnonymous&&auth.currentUser.emailVerified&&auth.currentUser.providerData.some(function(p){return p.providerId==='password';}));}
  function requireVerified(){if(!configured()){open();return false;}if(!initialized)initFirebase();if(!isVerified()){open();return false;}return true;}
  function currentUser(){return auth&&auth.currentUser;}
  // Read only the signed-in, email-verified customer's own profile.
  // No anonymous sign-in, database writes, or caching of personal details.
  function getSavedProfile(){
    if(!initFirebase())return Promise.resolve(null);
    return authReady.then(function(){
      var u=auth.currentUser;
      if(!isVerified())return null;
      var uid=u.uid;
      function clean(v,max){return typeof v==='string'?v.trim().slice(0,max):'';}
      return db.ref('customers/'+uid).once('value').then(function(snap){
        if(!isVerified()||auth.currentUser.uid!==uid)return null;
        var p=snap.val()||{};
        return {uid:uid,name:clean(p.name,100)||clean(u.displayName,100),
          phone:clean(p.phone,30),address:clean(p.address,500),
          postcode:clean(p.postcode,20),town:clean(p.town,100)};
      });
    });
  }
  // Wait for persisted Firebase auth state so a signed-in member is not replaced by a guest.
  // Only create an anonymous identity when a guest actually submits an order.
  function orderIdentity(){
    if(!initFirebase())return Promise.reject(new Error('Order service unavailable'));
    return authReady.then(function(){
      var u=auth.currentUser;
      if(u && (u.isAnonymous || u.providerData.some(function(p){return p.providerId==='password';})))return u;
      if(u)return Promise.reject(new Error('Please sign out of this account and retry'));
      if(!anonymousPending){
        anonymousPending=auth.signInAnonymously().then(function(c){
          if(!c.user || !c.user.isAnonymous)throw new Error('Guest sign-in failed');
          return c.user;
        });
        anonymousPending=anonymousPending.then(function(v){anonymousPending=null;return v;},function(e){anonymousPending=null;throw e;});
      }
      return anonymousPending;
    });
  }
  w.CustomerAuth={openBookings:bookingsScreen,open:open,close:close,isVerified:isVerified,requireVerified:requireVerified,currentUser:currentUser,getSavedProfile:getSavedProfile,orderIdentity:orderIdentity,init:initFirebase};
  d.addEventListener('DOMContentLoaded',function(){ensureUI();initFirebase();if(w.location.search.indexOf('emailVerified=1')!==-1){setTimeout(function(){open();},250);}});
})(window,document);
