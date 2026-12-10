/* HOMS TECH persistent left-side navigation drawer */
(function(){
 'use strict';
 if(window.__homsGlobalNavigationLoaded)return;
 window.__homsGlobalNavigationLoaded=true;
 var current=(location.pathname.split('/').pop()||'index.html').toLowerCase();
 var active={
  'product.html':'devices.html','client-area.html':'account.html','checkout.html':'cart.html'
 }[current]||current;
 var linkGroups=[
  {label:'Start',items:[['','Home','index.html','home'],['','Over HOMS TECH','about.html','about'],['','Contact','contact.html','contact']]},
  {label:'Winkel',items:[['','Telefoons & apparaten','devices.html','devices'],['🛍','Shop & accessoires','shop.html',null],['','Winkelwagen','cart.html','cart']]},
  {label:'Service',items:[['','Reparatie aanvragen','repair.html','repair'],['','Reparatieprijzen','prices.html','prices'],['','Uw toestel verkopen','uw-toestel-verkopen.html','trade-in'],['⭐','Klantbeoordelingen','reviews.html','reviews']]},
  {label:'Account',items:[['','Mijn account','account.html','account']]}
 ];
 var style=document.createElement('style');
 style.textContent=`
 #homsMenuButton{position:static;flex:0 0 48px;width:48px;height:48px;margin:0 10px 0 0;padding:0;border:0;border-radius:8px;background:transparent;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;cursor:pointer;transition:background .18s ease}
 #homsMenuButton:hover{background:#f1f5f9}
 #homsMenuButton:active{transform:scale(.96)}
 #homsMenuButton span{width:28px;height:3px;background:#071d2d;border-radius:2px;display:block}
 .homs-account-icon{overflow:visible!important}
 .homs-account-wave-arm{transform-box:view-box;transform-origin:18.8px 30.1px;animation:homs-account-wave 2.15s ease-in-out 1 both}
 @keyframes homs-account-wave{
  0%,10%{transform:rotate(0);opacity:1}
  20%{transform:rotate(-13deg);opacity:1}
  30%{transform:rotate(10deg);opacity:1}
  40%{transform:rotate(-12deg);opacity:1}
  50%{transform:rotate(9deg);opacity:1}
  60%{transform:rotate(-7deg);opacity:1}
  72%{transform:rotate(0);opacity:1}
  86%,100%{transform:rotate(0);opacity:0}
 }
 @media(prefers-reduced-motion:reduce){.homs-account-wave-arm{animation:none!important;opacity:0!important}}
 #homsMenuBackdrop{position:fixed;inset:0;background:#06131e88;z-index:100003;opacity:0;visibility:hidden;transition:.22s}
 #homsMenuBackdrop.open{opacity:1;visibility:visible}
 #homsMenuDrawer{position:fixed;inset:0 auto 0 0;width:min(92vw,430px);height:100dvh;max-height:100dvh;background:#fff;z-index:100004;transform:translateX(-105%);transition:transform .25s ease;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;box-shadow:15px 0 40px #0002;font-family:Arial,Helvetica,sans-serif;border-radius:0 22px 22px 0;padding-bottom:env(safe-area-inset-bottom)}
 #homsMenuDrawer.open{transform:translateX(0)}
 #homsMenuDrawer .homs-menu-head{min-height:92px;padding:15px 22px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e5eaf0;background:#fff;font-size:20px;font-weight:900;color:#071d2d}
 #homsMenuDrawer .homs-menu-logo{display:block;width:min(78%,270px);height:auto;max-height:64px;object-fit:contain;object-position:left center}
 #homsMenuDrawer .homs-menu-head span{color:#60a5fa}
    #homsMenuDrawer .homs-menu-close{border:0;background:transparent;font-size:30px;color:#334155;cursor:pointer}
 #homsMenuDrawer .homs-menu-label{padding:18px 22px 8px;color:#687d90;font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
 #homsMenuDrawer .homs-menu-group{padding:0 18px 10px}
 #homsMenuDrawer .homs-menu-group+.homs-menu-group{border-top:1px solid #edf1f5}
 #homsMenuDrawer a{min-height:82px;padding:7px 10px;display:flex;align-items:center;gap:14px;border-bottom:1px solid #e8eef4;color:#102a43;text-decoration:none;font-size:16px;font-weight:700}
 #homsMenuDrawer a .homs-menu-icon{width:70px;height:70px;flex:0 0 70px;display:flex;align-items:center;justify-content:center;font-size:28px}
 #homsMenuDrawer a .homs-menu-icon img{display:block;width:100%;height:100%;object-fit:contain;image-rendering:auto;filter:drop-shadow(0 3px 4px rgba(16,42,67,.10))}
 #homsMenuDrawer a .homs-menu-icon{overflow:visible;background:none;border-radius:0}
 #homsMenuDrawer a.homs-menu-account .homs-menu-icon img{width:100%;height:100%}
 #homsMenuDrawer a .homs-menu-title{flex:1;line-height:1.25}
 #homsMenuDrawer a .homs-menu-chevron{font-size:29px;line-height:1;color:#687d90;font-weight:400;padding:0 5px}
 #homsMenuDrawer a.active{background:#f0f6ff;color:#1765c2;border-radius:12px}
 #homsMenuDrawer a.homs-menu-account{min-height:94px;margin-top:8px;background:linear-gradient(100deg,#edf5ff,#dcecff);border:1px solid #cbdff4;border-radius:20px;color:#1765c2}
 #homsMenuDrawer a.homs-menu-account .homs-menu-icon{width:78px;height:78px;flex-basis:78px}
 @media(max-width:560px){#homsMenuDrawer .homs-menu-head{min-height:82px;padding:12px 18px}#homsMenuDrawer .homs-menu-group{padding-left:12px;padding-right:12px}#homsMenuDrawer a{min-height:78px;gap:10px}#homsMenuDrawer a .homs-menu-icon{width:64px;height:64px;flex-basis:64px}#homsMenuDrawer a.homs-menu-account .homs-menu-icon{width:70px;height:70px;flex-basis:70px}}



 body.homs-menu-open{overflow:hidden}
 header:has(#homsMenuButton),.ht-header:has(#homsMenuButton){position:relative!important;top:auto!important}
 @media(min-width:900px){#homsMenuButton{left:18px;right:auto}}
 `;
 document.head.appendChild(style);
 var headerFix=document.createElement('style');
 headerFix.textContent=`
 header.ht-header .ht-container,.homs-header-row{width:100%!important;max-width:none!important;box-sizing:border-box!important}
 header:not(.ht-header)>.container{width:100%!important;max-width:none!important;margin-left:0!important;margin-right:0!important;padding-left:12px!important;padding-right:12px!important;box-sizing:border-box!important}
 header .container:has(>.homs-header-row){width:100%!important;max-width:none!important;padding-left:24px!important;padding-right:24px!important;margin-left:0!important;margin-right:0!important;box-sizing:border-box!important}
 .homs-header-row{position:relative!important;display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px!important;width:100%!important;padding:12px 20px!important;box-sizing:border-box!important;min-height:72px!important}
 .homs-header-row{justify-content:flex-start!important}
 .homs-header-row .logo,.homs-header-row .brand,.homs-header-row .ht-brand{margin-left:8px!important;margin-right:auto!important;flex:0 1 155px!important}
 .homs-header-row .header-actions{z-index:2!important}
 .homs-header-row #homsMenuButton{order:1!important;position:static!important;flex:0 0 42px!important;width:42px!important;height:42px!important;margin:0 4px 0 0!important;padding:0!important}
 .homs-header-row .brand,.homs-header-row .ht-brand,.homs-header-row .logo{order:2!important;display:flex!important;align-items:center!important;flex:0 1 150px!important;min-width:70px!important;max-width:170px!important;font-size:0!important;line-height:0!important}
 .homs-header-row .brand img,.homs-header-row .ht-brand img,.homs-header-row .logo img{display:block!important;width:100%!important;max-width:155px!important;height:auto!important;max-height:48px!important;object-fit:contain!important}
 .homs-header-row form.ht-search,.homs-header-row form.search,.homs-header-row .search{order:5!important;display:flex!important;align-items:center!important;gap:8px!important;flex:0 0 100%!important;width:100%!important;max-width:100%!important;min-width:0!important;height:46px!important;margin:8px 0 0!important;padding:0 5px 0 16px!important;box-sizing:border-box!important;border:1.5px solid #c9d4e1!important;border-radius:999px!important;background:#fff!important;box-shadow:none!important;transition:border-color .15s,box-shadow .15s!important}
 .homs-header-row form.ht-search:focus-within,.homs-header-row form.search:focus-within,.homs-header-row .search:focus-within{border-color:#0b63ce!important;box-shadow:0 0 0 3px rgba(11,99,206,.16)!important}
 .homs-header-row form.ht-search>span,.homs-header-row form.search>span,.homs-header-row .search>span{display:inline-flex!important;flex:0 0 20px!important;width:20px!important;height:20px!important;align-items:center!important;justify-content:center!important;color:#64748b!important;font-size:0!important}
 .homs-header-row form.ht-search>span svg,.homs-header-row form.search>span svg,.homs-header-row .search>span svg{width:20px!important;height:20px!important;fill:none!important;stroke:currentColor!important;stroke-width:2!important;stroke-linecap:round!important}
 .homs-header-row form.ht-search input,.homs-header-row form.search input,.homs-header-row .search input{flex:1 1 auto!important;width:100%!important;min-width:0!important;height:100%!important;padding:0 3px!important;border:0!important;outline:0!important;background:transparent!important;box-shadow:none!important;font-size:14px!important;color:#14283b!important}
 .homs-header-row form.ht-search button,.homs-header-row form.search button,.homs-header-row .search button{flex:0 0 auto!important;height:36px!important;min-width:82px!important;padding:0 18px!important;border:0!important;border-radius:999px!important;background:#0b63ce!important;color:white!important;font-size:14px!important;font-weight:700!important;box-shadow:none!important;cursor:pointer!important}
 .homs-header-row form.ht-search button:hover,.homs-header-row form.search button:hover,.homs-header-row .search button:hover{background:#0a54ae!important}
 .homs-header-row .header-actions,.homs-header-row .ht-actions,.homs-header-row .headlinks,.homs-header-row .actions{order:4!important;display:flex!important;align-items:center!important;gap:10px!important;flex:0 0 auto!important;width:auto!important;min-width:0!important;margin-left:0!important;position:static!important;top:auto!important;right:auto!important}
 .homs-header-row .homs-icon-link{display:inline-flex!important;align-items:center!important;justify-content:center!important;position:relative!important;width:36px!important;height:42px!important;padding:0!important;color:#071d2d!important;font-size:0!important;text-decoration:none!important}
 .homs-header-row .homs-icon-link svg{display:block!important;width:29px!important;height:29px!important;fill:none!important;stroke:#071d2d!important;stroke-width:2.1!important;stroke-linecap:round!important;stroke-linejoin:round!important}
 .homs-header-row .homs-cart-badge{position:absolute!important;top:-2px!important;right:-5px!important;min-width:17px!important;height:17px!important;padding:0 4px!important;border-radius:99px!important;background:#2563eb!important;color:#fff!important;font-size:10px!important;font-weight:800!important;line-height:17px!important;text-align:center!important}
 @media(max-width:560px){
  .homs-header-row{padding:12px 20px!important;gap:6px!important}
  .homs-header-row .brand,.homs-header-row .ht-brand,.homs-header-row .logo{flex-basis:150px!important;max-width:170px!important}
  .homs-header-row .brand img,.homs-header-row .ht-brand img,.homs-header-row .logo img{max-width:155px!important;max-height:42px!important}
  .homs-header-row form.ht-search,.homs-header-row form.search,.homs-header-row .search{height:44px!important;margin-top:8px!important;padding-left:12px!important}
  .homs-header-row form.ht-search button,.homs-header-row form.search button,.homs-header-row .search button{height:34px!important;min-width:76px!important;padding:0 14px!important}
  .homs-header-row .header-actions,.homs-header-row .ht-actions,.homs-header-row .headlinks,.homs-header-row .actions{gap:5px!important;right:auto!important;position:static!important}
  .homs-header-row .homs-icon-link{width:32px!important}
 }
 `;

 document.head.appendChild(headerFix);

 var legacyNavigationSelector='.homs-global-nav, header nav, .desktop-nav, .nav-inner, nav.nav, .navbar, .main-nav, .site-nav, .ht-nav';
 function removeLegacyNavigation(root){
  var elements=[];
  if(root===document){
   elements=Array.from(document.querySelectorAll(legacyNavigationSelector));
  }else if(root&&root.nodeType===1){
   if(root.matches(legacyNavigationSelector))elements.push(root);
   elements=elements.concat(Array.from(root.querySelectorAll(legacyNavigationSelector)));
  }
  elements.forEach(function(el){
   if(!el.closest('#homsMenuDrawer'))el.remove();
  });
 }
 removeLegacyNavigation(document);
 var navObserver=new MutationObserver(function(records){
  records.forEach(function(record){
   record.addedNodes.forEach(function(node){removeLegacyNavigation(node)});
  });
 });
 navObserver.observe(document.documentElement,{childList:true,subtree:true});
 var button=document.createElement('button');button.id='homsMenuButton';button.type='button';button.setAttribute('aria-label','Menu openen');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','homsMenuDrawer');button.innerHTML='<span></span><span></span><span></span>';
 var backdrop=document.createElement('div');backdrop.id='homsMenuBackdrop';
 var drawer=document.createElement('aside');drawer.id='homsMenuDrawer';drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');drawer.setAttribute('aria-label','Hoofdnavigatie');drawer.setAttribute('aria-hidden','true');
 var head=document.createElement('div');head.className='homs-menu-head';head.innerHTML='<img class="homs-menu-logo" src="/assets/homs-tech-logo-light.webp" alt="HOMS TECH">';
 var close=document.createElement('button');close.className='homs-menu-close';close.type='button';close.setAttribute('aria-label','Menu sluiten');close.textContent='×';head.appendChild(close);drawer.appendChild(head);
 linkGroups.forEach(function(group){
  var section=document.createElement('section');section.className='homs-menu-group';section.setAttribute('aria-label',group.label);
  var label=document.createElement('div');label.className='homs-menu-label';label.textContent=group.label;section.appendChild(label);
  group.items.forEach(function(item){
   var a=document.createElement('a');a.href=item[2];if(item[2]===active){a.classList.add('active');a.setAttribute('aria-current','page')}
   if(item[3]==='account')a.classList.add('homs-menu-account');
   var icon=document.createElement('span');icon.className='homs-menu-icon';
   if(item[3]){
    icon.classList.add('homs-menu-icon--'+item[3]);
    var image=document.createElement('img');
    image.src='/assets/images/menu/'+(item[3]==='reviews'?'file_00000000c72081f498c2ffdd9a3ebf4a':item[3])+'.webp';
    image.alt='';
    image.decoding='async';
    image.loading='lazy';
    icon.appendChild(image);
   }else{icon.textContent=item[0]}
   var title=document.createElement('span');title.className='homs-menu-title';title.textContent=item[1];
   var chevron=document.createElement('span');chevron.className='homs-menu-chevron';chevron.setAttribute('aria-hidden','true');chevron.textContent='›';
   a.appendChild(icon);a.appendChild(title);a.appendChild(chevron);section.appendChild(a);
  });
  drawer.appendChild(section);
 });
 // Hide the Shop navigation entry whenever the admin has temporarily disabled the page.
 fetch('/api/shop/status',{cache:'no-store'}).then(function(response){
  if(!response.ok)throw new Error('Shop status unavailable');
  return response.json();
 }).then(function(status){
  if(status.enabled===false){
   drawer.querySelectorAll('a[href="shop.html"]').forEach(function(link){link.remove()});
  }
 }).catch(function(){/* Keep navigation unchanged if status cannot be checked. */});

 function setOpen(v){
  var wasOpen=drawer.classList.contains('open');
  drawer.classList.toggle('open',v);
  backdrop.classList.toggle('open',v);
  document.body.classList.toggle('homs-menu-open',v);
  button.setAttribute('aria-expanded',String(v));
  drawer.setAttribute('aria-hidden',String(!v));
  if(v&&!wasOpen)close.focus();
  if(!v&&wasOpen)button.focus();
 }
 button.addEventListener('click',function(){setOpen(true)});close.addEventListener('click',function(){setOpen(false)});backdrop.addEventListener('click',function(){setOpen(false)});drawer.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){setOpen(false)})});document.addEventListener('keydown',function(e){
  if(!drawer.classList.contains('open'))return;
  if(e.key==='Escape'){e.preventDefault();setOpen(false);return}
  if(e.key==='Tab'){
   var focusable=[close].concat(Array.from(drawer.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')));
   var first=focusable[0];var last=focusable[focusable.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
  }
 });
 var siteHeader=document.querySelector('header');
 var headerRow=siteHeader&&siteHeader.querySelector('.ht-header-main,.header-main,.head,.wrap');
 if(headerRow){
  headerRow.classList.add('homs-header-row');
  headerRow.style.setProperty('display','grid','important');
  headerRow.style.setProperty('grid-template-columns','42px minmax(0,1fr) auto','important');
  headerRow.style.setProperty('align-items','center','important');
  headerRow.style.setProperty('column-gap','10px','important');
  headerRow.style.setProperty('row-gap','8px','important');
  headerRow.style.setProperty('width','100%','important');
  headerRow.style.setProperty('box-sizing','border-box','important');
  var brand=headerRow.querySelector('.brand,.ht-brand,.logo');
  var search=headerRow.querySelector('form.search,form.ht-search,.search');
  var actions=headerRow.querySelector('.header-actions,.ht-actions,.headlinks,.actions');
  if(!actions){actions=document.createElement('div');actions.className='header-actions';headerRow.appendChild(actions)}
  headerRow.insertBefore(button,headerRow.firstChild);
  if(brand){brand.style.setProperty('grid-column','2','important');brand.style.setProperty('grid-row','1','important');brand.style.setProperty('min-width','0','important');brand.style.setProperty('width','100%','important');brand.style.setProperty('max-width','none','important');brand.style.setProperty('margin','0','important')}
  button.style.setProperty('grid-column','1','important');
  button.style.setProperty('grid-row','1','important');
  if(search){var searchIcon=search.querySelector(':scope > span');if(searchIcon&&searchIcon.textContent.trim()==='\u2315'){searchIcon.setAttribute('aria-hidden','true');searchIcon.innerHTML='<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'}search.style.setProperty('grid-column','1 / -1','important');search.style.setProperty('grid-row','2','important');search.style.setProperty('order','5','important');search.style.setProperty('flex','0 0 100%','important');search.style.setProperty('width','100%','important');search.style.setProperty('max-width','100%','important');search.style.setProperty('min-width','0','important');search.style.setProperty('box-sizing','border-box','important')}
  actions.style.setProperty('grid-column','3','important');
  actions.style.setProperty('grid-row','1','important');
  actions.style.setProperty('order','4','important');
  actions.style.setProperty('display','flex','important');
  actions.style.setProperty('align-items','center','important');
  actions.style.setProperty('gap','12px','important');
  actions.style.setProperty('margin-left','auto','important');
  actions.style.setProperty('flex','0 0 auto','important');
  actions.style.setProperty('width','auto','important');
  actions.style.setProperty('min-width','0','important');
  actions.style.setProperty('flex-wrap','nowrap','important');
  actions.style.setProperty('position','static','important');
  actions.style.setProperty('top','auto','important');
  actions.style.setProperty('right','auto','important');
  actions.style.setProperty('margin-left','0','important');
  actions.style.setProperty('justify-self','end','important');
  headerRow.style.setProperty('position','relative','important');
  Array.from(actions.querySelectorAll('a')).forEach(function(link){
   if(!/account|cart/i.test(link.getAttribute('href')||''))link.remove();
  });
  var account=actions.querySelector('a[href*="account"]');
  if(!account){account=document.createElement('a');account.href='account.html';actions.appendChild(account)}
  var cart=actions.querySelector('a[href*="cart"]');
  if(!cart){cart=document.createElement('a');cart.href='cart.html';actions.appendChild(cart)}
  function makeIcon(link,type){
   var count=link.querySelector('.cart-count,#cartCount,.cart-count span');
   var countText=count?count.textContent.trim():'';
   link.classList.add('homs-icon-link');
   link.style.setProperty('display','inline-flex','important');
   link.style.setProperty('align-items','center','important');
   link.style.setProperty('justify-content','center','important');
   link.style.setProperty('width','36px','important');
   link.style.setProperty('height','42px','important');
   link.style.setProperty('font-size','0','important');
   link.style.setProperty('color','#071d2d','important');
   link.style.setProperty('text-decoration','none','important');
   link.setAttribute('aria-label',type==='account'?'Mijn account':'Winkelwagen');
   link.setAttribute('title',type==='account'?'Mijn account':'Winkelwagen');
   link.innerHTML=type==='account'
    ? '<svg class="homs-account-icon" viewBox="0 0 48 48" width="30" height="30" fill="none" stroke="#071d2d" stroke-width="2.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="29.5" cy="10.5" r="6.1"></circle><path d="M25.5 16.2C20.5 18.1 17.2 23.2 17.2 30.5V38.8c6.5 3.2 17.6 3.2 24 0V31.5c0-8-4.4-13.3-8.4-15"></path><g class="homs-account-wave-arm"><path d="M18.8 30.1C16.8 27.3 14.2 24.5 12.3 21.8C10.6 19.3 8.7 16.1 7.6 13.7C6.4 11.2 7.3 8.9 9.2 8.4C11.2 7.9 12.7 9.2 13.7 11.3C15 14.2 16.5 17.4 18.3 19.2C19.6 20.5 21.3 20.9 23.1 20.1"></path></g></svg>'
    : '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#071d2d" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.5" fill="none"></circle><circle cx="19" cy="20" r="1.5" fill="none"></circle><path d="M2 3h2l2.6 12.2a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 1.9-1.4L22 8H6" fill="none"></path></svg>';
   if(type==='cart'&&countText){var badge=document.createElement('span');badge.className='homs-cart-badge';badge.textContent=countText;link.appendChild(badge)}
  }
  makeIcon(account,'account');makeIcon(cart,'cart');
  /* One cart badge for every page, read from the stored cart (sum of quantities). */
  function cartQty(){try{var a=JSON.parse(localStorage.getItem('homsTechCart')||'[]');return Array.isArray(a)?a.reduce(function(n,i){return n+Math.max(1,Number(i&&i.qty)||1)},0):0}catch(e){return 0}}
  function syncCartBadge(){
   var n=cartQty(),b=cart.querySelector('.homs-cart-badge');
   if(!n){if(b)b.remove();return}
   if(!b){b=document.createElement('span');b.className='homs-cart-badge';cart.appendChild(b)}
   b.textContent=n>99?'99+':String(n);
  }
  syncCartBadge();
  window.addEventListener('storage',function(e){if(!e.key||e.key==='homsTechCart')syncCartBadge()});
  document.addEventListener('click',function(){setTimeout(syncCartBadge,250)},true);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)syncCartBadge()});
  window.HomsSyncCartBadge=syncCartBadge;
 }else if(siteHeader){siteHeader.insertBefore(button,siteHeader.firstChild)}
 else{document.body.insertBefore(button,document.body.firstChild)}
 document.body.appendChild(backdrop);document.body.appendChild(drawer);
})();
// Shared footer renderer: one consistent, functional footer across the site.
(function(){
 // Contact buttons first (one shared source), then the footer that reuses its request.
 ["/assets/homs-contact.js?v=20261125-c1","/assets/homs-site-footer.js?v=20261210-foot7"].forEach(function(src){
  var script=document.createElement("script");
  script.src=src;
  script.async=false;
  document.head.appendChild(script);
 });
})();
// HOMS TECH configurable announcement bar on every page.
(function(){var script=document.createElement("script");script.src="/assets/homs-announcement-bars.js?v=20261206-instant2";script.onload=function(){var benefits=document.createElement("script");benefits.src="/assets/homs-benefits-strip.js?v=1";document.head.appendChild(benefits)};document.head.appendChild(script)})();

/* Live search suggestions for the shared header search box. */
(function(){
  "use strict";
  if(window.__homsSuggestLoaded)return;
  window.__homsSuggestLoaded=true;
  var MAX_PHONES=4,MAX_SHOP=4,cache=null,loading=null;
  var css='.homs-suggest{position:absolute;left:0;right:0;top:calc(100% + 8px);z-index:10000;background:#fff;border:1px solid #d5dde8;border-radius:16px;box-shadow:0 18px 44px rgba(15,37,64,.18);padding:6px;max-height:min(420px,70vh);overflow:auto;text-align:left}'
    +'.homs-suggest[hidden]{display:none}'
    +'.homs-suggest a{display:flex;align-items:center;gap:12px;padding:8px 10px;border-radius:11px;color:#0f2540;text-decoration:none;min-height:48px}'
    +'.homs-suggest a:hover,.homs-suggest a[aria-selected=true]{background:#eef4fb}'
    +'html body .homs-suggest .hs-name{font-size:15px!important;font-weight:650!important;color:#0f2540!important}html body .homs-suggest .hs-meta{font-size:12.5px!important;font-weight:500!important;color:#64748b!important}'
    +'.homs-suggest .hs-img{flex:0 0 40px;width:40px;height:40px;border-radius:9px;background:#eef2f7 center/cover no-repeat}'
    +'.homs-suggest .hs-text{display:flex;flex-direction:column;min-width:0;flex:1}'
    +'.homs-suggest .hs-name{font-size:15px;font-weight:650;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    +'.homs-suggest .hs-meta{font-size:12.5px;color:#64748b;line-height:1.3}'
    +'.homs-suggest .hs-all{border-top:1px solid #e6ecf3;border-radius:0 0 11px 11px;margin-top:4px;color:#0b63ce;font-weight:650;font-size:14px}'
    +'.homs-suggest .hs-empty{padding:12px 12px;color:#64748b;font-size:14px}'
    +'.homs-suggest .hs-head{padding:8px 10px 4px;font-size:12px;font-weight:700;color:#64748b;letter-spacing:.02em}'
    +'.homs-suggest .hs-chips{display:flex;flex-wrap:wrap;gap:6px;padding:4px 8px 8px}'
    +'.homs-suggest a.hs-chip{display:inline-flex;min-height:34px;padding:6px 12px;border:1px solid #e3e8ef;border-radius:999px;font-size:13.5px;font-weight:600;color:#1f3550;gap:6px}'
    +'.homs-suggest a.hs-chip:hover,.homs-suggest a.hs-chip[aria-selected=true]{background:#eef4fb;border-color:#cfe0f5}';
  function load(){
    if(cache)return Promise.resolve(cache);
    if(loading)return loading;
    var opts={headers:{Accept:"application/json"}};
    function get(url){return fetch(url,opts).then(function(r){return r.ok?r.json():{}}).catch(function(){return {}})}
    loading=Promise.all([get("/api/site?view=devices"),get("/api/site?view=shop")]).then(function(res){
      var phones=Array.isArray(res[0].phones)?res[0].phones:[];
      var shop=Array.isArray(res[1].shopProducts)?res[1].shopProducts:[];
      var seen={};
      cache={
        phones:phones.filter(function(p){return p&&p.active!==false&&String(p.name||"").trim()}).map(function(p){
          return {name:String(p.name).trim(),brand:String(p.brand||"").trim(),img:pickImg(p)}
        }).filter(function(p){var k=p.name.toLowerCase();if(seen[k])return false;seen[k]=1;return true}),
        shop:shop.filter(function(p){return p&&p.active!==false&&String(p.name||"").trim()&&p.id!=null}).map(function(p){
          return {id:String(p.id),name:String(p.name).trim(),brand:String(p.brand||"").trim(),category:String(p.category||"").trim(),img:pickImg(p)}
        })
      };
      return cache;
    });
    return loading;
  }
  function pickImg(p){
    var g=p.colorGalleryImages&&typeof p.colorGalleryImages==="object"?Object.keys(p.colorGalleryImages).map(function(k){var a=p.colorGalleryImages[k];return Array.isArray(a)?a[0]:""}).filter(Boolean)[0]:"";
    var c=[p.image,p.imageUrl,Array.isArray(p.images)?p.images[0]:"",Array.isArray(p.photos)?p.photos[0]:"",g];
    for(var i=0;i<c.length;i++){
      var v=typeof c[i]==="string"?c[i]:(c[i]&&typeof c[i].url==="string"?c[i].url:"");
      if(v&&!/^(data|javascript):/i.test(v)&&/^(https?:\/\/|\/|[\w.-]+\/)/.test(v))return v;
    }
    return "";
  }
  function match(list,tokens,hay){
    return list.map(function(item){
      var h=hay(item).toLowerCase(),ok=tokens.every(function(t){return h.indexOf(t)!==-1});
      if(!ok)return null;
      return {item:item,rank:item.name.toLowerCase().indexOf(tokens[0])===0?0:1};
    }).filter(Boolean).sort(function(a,b){return a.rank-b.rank}).map(function(x){return x.item});
  }
  function row(href,name,meta,img){
    var a=document.createElement("a");a.href=href;a.setAttribute("role","option");a.tabIndex=-1;
    var im=document.createElement("span");im.className="hs-img";if(img)im.style.backgroundImage='url("'+img.replace(/"/g,"%22")+'")';
    var t=document.createElement("span");t.className="hs-text";
    var n=document.createElement("span");n.className="hs-name";n.textContent=name;
    var m=document.createElement("span");m.className="hs-meta";m.textContent=meta;
    t.appendChild(n);t.appendChild(m);a.appendChild(im);a.appendChild(t);return a;
  }
  function init(form){
    if(form.__homsSuggest)return;
    var input=form.querySelector("input[name=search],input[type=search],input");
    if(!input)return;
    form.__homsSuggest=true;
    if(getComputedStyle(form).position==="static")form.style.position="relative";
    var box=document.createElement("div");box.className="homs-suggest";box.id="homsSuggest"+Math.floor(Math.random()*1e6);box.hidden=true;box.setAttribute("role","listbox");box.setAttribute("aria-label","Zoeksuggesties");
    form.appendChild(box);
    input.setAttribute("autocomplete","off");input.setAttribute("aria-controls",box.id);input.setAttribute("aria-expanded","false");
    var timer=null,active=-1,seq=0;
    function items(){return Array.prototype.slice.call(box.querySelectorAll("a"))}
    function hide(){box.hidden=true;active=-1;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant")}
    function setActive(i){
      var list=items();if(!list.length)return;
      active=(i+list.length)%list.length;
      list.forEach(function(a,k){a.setAttribute("aria-selected",k===active?"true":"false");a.id=box.id+"-"+k});
      input.setAttribute("aria-activedescendant",list[active].id);list[active].scrollIntoView({block:"nearest"});
    }
    function render(q,data){
      var tokens=q.toLowerCase().split(/\s+/).filter(Boolean);
      var phones=match(data.phones,tokens,function(p){return p.name+" "+p.brand}).slice(0,MAX_PHONES);
      var shop=match(data.shop,tokens,function(p){return p.name+" "+p.brand+" "+p.category}).slice(0,MAX_SHOP);
      box.textContent="";
      phones.forEach(function(p){box.appendChild(row("devices.html?search="+encodeURIComponent(p.name),p.name,"Toestel"+(p.brand?" · "+p.brand:""),p.img))});
      shop.forEach(function(p){box.appendChild(row("shop.html?product="+encodeURIComponent(p.id),p.name,"Onderdeel"+(p.category?" · "+p.category:""),p.img))});
      if(!phones.length&&!shop.length){var e=document.createElement("div");e.className="hs-empty";e.textContent="Geen directe resultaten. Druk op Zoek om verder te zoeken.";box.appendChild(e)}
      var all=document.createElement("a");all.className="hs-all";all.href="devices.html?search="+encodeURIComponent(q);all.setAttribute("role","option");all.tabIndex=-1;
      all.textContent="Alle resultaten voor “"+q+"”";box.appendChild(all);
      box.hidden=false;active=-1;input.setAttribute("aria-expanded","true");
    }
    /* Empty field: a few quick picks (newest phones + common repairs). */
    function quick(data){
      box.textContent="";
      var head=document.createElement("div");head.className="hs-head";head.textContent="Populair";box.appendChild(head);
      var wrap=document.createElement("div");wrap.className="hs-chips";
      function chip(href,text){var a=document.createElement("a");a.className="hs-chip";a.href=href;a.setAttribute("role","option");a.tabIndex=-1;a.textContent=text;wrap.appendChild(a)}
      data.phones.slice(0,3).forEach(function(p){chip("devices.html?search="+encodeURIComponent(p.name),p.name)});
      chip("repair.html#reparatie-boeken","Scherm vervangen");
      chip("repair.html#reparatie-boeken","Batterij vervangen");
      chip("uw-toestel-verkopen.html","Toestel verkopen");
      box.appendChild(wrap);
      box.hidden=false;active=-1;input.setAttribute("aria-expanded","true");
    }
    function update(){
      var q=input.value.trim();
      if(q.length<2){if(document.activeElement===input&&!q){var my0=++seq;load().then(function(data){if(my0===seq&&!input.value.trim()&&document.activeElement===input)quick(data)})}else hide();return}
      var my=++seq;
      load().then(function(data){if(my===seq&&input.value.trim()===q)render(q,data)});
    }
    input.addEventListener("input",function(){clearTimeout(timer);timer=setTimeout(update,120)});
    input.addEventListener("focus",function(){update()});
    input.addEventListener("keydown",function(e){
      if(box.hidden)return;
      if(e.key==="ArrowDown"){e.preventDefault();setActive(active+1)}
      else if(e.key==="ArrowUp"){e.preventDefault();setActive(active-1)}
      else if(e.key==="Escape"){hide()}
      else if(e.key==="Enter"&&active>=0){e.preventDefault();var a=items()[active];if(a)location.href=a.href}
    });
    document.addEventListener("click",function(e){if(!form.contains(e.target))hide()});
  }
  function boot(){
    if(!document.getElementById("homs-suggest-style")){var s=document.createElement("style");s.id="homs-suggest-style";s.textContent=css;document.head.appendChild(s)}
    Array.prototype.forEach.call(document.querySelectorAll("form.ht-search,form.search"),init);
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
  window.addEventListener("load",boot);
})();
