(() => {
  "use strict";
  if (window.__homsSiteFooterLoaded) return;
  window.__homsSiteFooterLoaded = true;
  const year = new Date().getFullYear();
  const clean = value => String(value ?? "").trim();
  const esc = value => clean(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const digits = value => clean(value).replace(/\D/g, "");
  function installFooterStyles() {
    if (document.getElementById("homs-footer-layout-styles")) return;
    const style = document.createElement("style");
    style.id = "homs-footer-layout-styles";
    style.textContent = `
      footer.ht-site-footer.ht-site-footer--unified{display:block!important;width:100%!important;max-width:none!important;box-sizing:border-box!important;margin:32px 0 0!important;padding:34px 20px 16px!important;background:#071d2d!important;color:#cbd5e1!important;border:0!important;border-radius:0!important;box-shadow:none!important;font-size:14px!important}
      footer.ht-site-footer--unified *{box-sizing:border-box}
      footer.ht-site-footer--unified .hf-wrap{max-width:1180px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1.3fr) repeat(3,minmax(0,1fr));gap:32px;align-items:start}
      footer.ht-site-footer--unified .hf-logo{display:inline-block;font-size:22px;font-weight:900;color:#fff!important;text-decoration:none;letter-spacing:.01em}
      footer.ht-site-footer--unified .hf-logo span{color:#38b0ff}
      footer.ht-site-footer--unified .hf-desc{margin:8px 0 10px;color:#9fb4c9;line-height:1.5;font-size:13.5px}
      footer.ht-site-footer--unified .hf-meta{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 14px;color:#9fb4c9;font-size:13px}
      footer.ht-site-footer--unified .hf-btns{display:flex;gap:10px}
      footer.ht-site-footer--unified .hf-btn{display:inline-grid;place-items:center;width:46px;height:46px;border-radius:50%;text-decoration:none;color:#fff!important;background:#1278c8;transition:transform .15s}
      footer.ht-site-footer--unified .hf-btn:hover{transform:translateY(-2px)}
      footer.ht-site-footer--unified .hf-btn.wa{background:#25d366}
      footer.ht-site-footer--unified .hf-btn.ghost{background:rgba(255,255,255,.08)}
      footer.ht-site-footer--unified details{border:0;margin:0}
      footer.ht-site-footer--unified summary{list-style:none;color:#fff;font-weight:800;font-size:14.5px;margin:0 0 12px;cursor:default}
      footer.ht-site-footer--unified summary::-webkit-details-marker{display:none}
      footer.ht-site-footer--unified ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
      footer.ht-site-footer--unified li a{color:#9fb4c9!important;text-decoration:none;font-size:13.5px;line-height:1.4;overflow-wrap:anywhere}
      footer.ht-site-footer--unified li a:hover{color:#fff!important}
      footer.ht-site-footer--unified .hf-bottom{max-width:1180px;margin:26px auto 0;padding-top:14px;border-top:1px solid #16314a;display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 16px;font-size:12.5px;color:#7d93a9}
      footer.ht-site-footer--unified .hf-bottom a{color:#9fb4c9!important;text-decoration:none;font-size:12.5px!important;padding:0!important;font-weight:600!important}
      footer.ht-site-footer--unified .hf-legal{display:flex;gap:16px}
      footer.ht-site-footer--unified>.ht-review-widget,footer.ht-site-footer--unified>[data-review-widget]{max-width:1180px;margin:22px auto 0}
      @media(max-width:820px){
        footer.ht-site-footer.ht-site-footer--unified{padding:24px 16px 90px!important;margin-top:24px!important}
        footer.ht-site-footer--unified .hf-wrap{grid-template-columns:1fr;gap:0}
        footer.ht-site-footer--unified .hf-brand{padding-bottom:16px}
        footer.ht-site-footer--unified details{border-top:1px solid #16314a}
        footer.ht-site-footer--unified summary{display:flex;justify-content:space-between;align-items:center;margin:0;padding:14px 0;cursor:pointer;font-size:14px}
        footer.ht-site-footer--unified summary::after{content:"+";color:#38b0ff;font-size:20px;font-weight:700;line-height:1}
        footer.ht-site-footer--unified details[open] summary::after{content:"−"}
        footer.ht-site-footer--unified details ul{padding:0 0 14px;display:grid;grid-template-columns:1fr 1fr;gap:10px 12px}
        footer.ht-site-footer--unified .hf-bottom{margin-top:0;flex-direction:column;align-items:flex-start;gap:6px}
      }
    `;
    document.head.appendChild(style);
  }
  const ICON_WA = '<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M16.04 3C9.4 3 4.02 8.37 4.02 15c0 2.12.55 4.19 1.6 6.01L4 28l7.17-1.88A12 12 0 0 0 16.04 27C22.67 27 28.05 21.63 28.05 15S22.67 3 16.04 3Zm0 21.98c-1.8 0-3.56-.48-5.1-1.4l-.37-.22-4.25 1.11 1.14-4.14-.24-.38A9.94 9.94 0 0 1 6.05 15c0-5.5 4.49-9.98 9.99-9.98S26.03 9.5 26.03 15s-4.49 9.98-9.99 9.98Zm5.48-7.47c-.3-.15-1.78-.88-2.05-.98-.28-.1-.48-.15-.68.15-.2.3-.78.98-.95 1.18-.18.2-.35.22-.65.08-.3-.15-1.27-.47-2.42-1.5-.9-.8-1.5-1.78-1.67-2.08-.18-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.02-.53-.08-.15-.68-1.63-.93-2.23-.24-.58-.49-.5-.68-.51h-.58c-.2 0-.53.08-.8.38-.28.3-1.05 1.03-1.05 2.5s1.08 2.9 1.23 3.1c.15.2 2.12 3.23 5.13 4.53.72.31 1.28.5 1.71.64.72.23 1.38.2 1.9.12.58-.09 1.78-.73 2.03-1.43.25-.7.25-1.3.18-1.43-.08-.13-.28-.2-.58-.35Z"/></svg>';
  const ICON_TEL = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.34 1.78.65 2.62a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.46-1.22a2 2 0 0 1 2.11-.45c.84.31 1.72.53 2.62.65A2 2 0 0 1 22 16.92Z"/></svg>';
  const groups = {
    about: [["Home","index.html"],["Over HOMS TECH","about.html"],["Contact","contact.html"]],
    services: [["Telefoons bekijken","devices.html"],["Telefoon repareren","repair.html"],["Uw toestel verkopen","uw-toestel-verkopen.html"],["Reparatieprijzen","prices.html"],["Reparatie volgen","reparatie-volgen.html"],["Klantbeoordelingen","reviews.html"]],
    help: [["Algemene voorwaarden","voorwaarden.html"],["Garantie & retourneren","voorwaarden.html#garantie"],["Privacybeleid","privacybeleid.html"],["Cookie-instellingen","#cookie-settings"]]
  };
  const list = items => items.map(([label,url]) => '<li><a href="'+url+'"'+(url==="#cookie-settings"?' data-footer-cookie-settings':'')+'>'+esc(label)+'</a></li>').join("");
  /* Link groups are open on wide screens and fold away on phones. */
  const wide = () => window.matchMedia("(min-width:821px)").matches;
  function syncFolds(host) {
    host.querySelectorAll("details[data-fold]").forEach(d => { d.open = wide(); });
  }
  /* Company line (KvK, btw, address) from Admin › Bedrijfsgegevens; parts that are empty stay out. */
  function legalLine(company) {
    const c = company && typeof company === "object" ? company : {};
    const name = clean(c.tradeName) || "HOMS TECH";
    const place = [clean(c.postalCode), clean(c.city)].filter(Boolean).join(" ");
    const address = [clean(c.address), place].filter(Boolean).join(", ");
    const parts = ["© "+year+" "+name];
    if (clean(c.kvkNumber)) parts.push("KvK "+clean(c.kvkNumber));
    if (clean(c.vatId)) parts.push("Btw "+clean(c.vatId));
    if (address && clean(c.kvkNumber)) parts.push(address);
    if (parts.length === 1) parts.push("Refurbished · Reparatie · Service");
    return parts.join(" · ");
  }
  function render(host, settings, site, reviewWidgets = []) {
    const description = clean(settings.description) || "Refurbished apparaten · Telefoonreparatie · Service";
    const area = clean(settings.area || site.areas), hours = clean(settings.hours);
    const email = clean(settings.email), phone = clean(settings.phone || site.phone), whatsapp = clean(settings.whatsapp || site.whatsapp);
    const wa = digits(whatsapp);
    const tel = phone.replace(/[^+\d]/g,"");
    const contactLinks = [];
    if(phone) contactLinks.push(["Bel "+phone,"tel:"+tel]);
    if(email) contactLinks.push([email,"mailto:"+email]);
    contactLinks.push(["Contactpagina","contact.html"]);
    host.classList.add("ht-site-footer","ht-site-footer--unified");
    host.setAttribute("aria-label","Footer HOMS TECH");
    host.innerHTML =
      '<div class="hf-wrap">'+
        '<section class="hf-brand"><a class="hf-logo" href="index.html" aria-label="HOMS TECH – Home">HOMS<span>TECH</span></a>'+
        '<p class="hf-desc">'+esc(description)+'</p>'+
        ((area||hours)?'<p class="hf-meta">'+(area?'<span>📍 '+esc(area)+'</span>':'')+(hours?'<span>🕘 '+esc(hours)+'</span>':'')+'</p>':'')+
        '<div class="hf-btns">'+(wa?'<a class="hf-btn wa" href="https://wa.me/'+wa+'" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp">'+ICON_WA+'</a>':'')+
          (tel?'<a class="hf-btn" href="tel:'+tel+'" aria-label="Bel ons" title="Bel ons">'+ICON_TEL+'</a>':'<a class="hf-btn" href="contact.html" aria-label="Contact" title="Contact">'+ICON_TEL+'</a>')+'</div></section>'+
        '<details data-fold><summary>Over ons</summary><ul>'+list(groups.about)+'</ul></details>'+
        '<details data-fold><summary>Onze diensten</summary><ul>'+list(groups.services)+'</ul></details>'+
        '<details data-fold><summary>Service & contact</summary><ul>'+list(groups.help.slice(0,2))+contactLinks.map(([l,u])=>'<li><a href="'+esc(u)+'">'+esc(l)+'</a></li>').join("")+'</ul></details>'+
      '</div>'+
      '<div class="hf-bottom"><span>'+esc(legalLine(site.company))+'</span>'+
        '<div class="hf-legal"><a href="voorwaarden.html">Voorwaarden</a><a href="privacybeleid.html">Privacybeleid</a><a href="#cookie-settings" data-footer-cookie-settings>Cookies</a></div></div>';
    syncFolds(host);
    // Preserve existing review widget nodes across footer rebuilds.
    reviewWidgets.forEach(widget => host.appendChild(widget));
    host.querySelectorAll("[data-footer-cookie-settings]").forEach(link => link.addEventListener("click",event=>{
      event.preventDefault();
      const button=document.getElementById("homs-cookie-settings");
      if(button)button.click();else window.location.href="privacybeleid.html";
    }));
  }
  // Only re-sync when crossing the breakpoint (mobile scrolling fires resize).
  const mq = window.matchMedia("(min-width:821px)");
  const onChange = () => document.querySelectorAll("footer.ht-site-footer--unified").forEach(syncFolds);
  if (mq.addEventListener) mq.addEventListener("change", onChange); else if (mq.addListener) mq.addListener(onChange);
  async function init() {
    // Embedded flows (trade-in modal) show only the form, never the footer.
    if(document.documentElement.classList.contains("tradein-embed")||new URLSearchParams(location.search).get("embed")==="1")return;
    installFooterStyles();
    const hosts=[...document.querySelectorAll("footer")].filter(host=>!host.closest("#homs-cookie-banner"));
    if(!hosts.length)return;

    // Replace legacy markup immediately; never wait for the settings API before
    // showing the unified footer. This removes the visible old-to-new flash.
    const originals=hosts.map(host=>({
      host,
      html:host.innerHTML,
      className:host.className,
      ariaLabel:host.getAttribute("aria-label"),
      reviewWidgets:[...host.querySelectorAll("[data-review-widget]")]
    }));
    originals.forEach(({host,reviewWidgets})=>render(host,{},{},reviewWidgets));

    try {
      let data;
      if(window.HomsContact){
        data=await window.HomsContact.load();
        if(!data||!data.homepage)throw new Error("Footer settings unavailable");
      }else{
        const response=await fetch("/api/site?view=footer",{headers:{Accept:"application/json"},cache:"no-store"});
        if(!response.ok)throw new Error("HTTP "+response.status);
        data=await response.json();
      }
      const site={...data,homepage:data.homepage||{}};
      const settings=site.homepage?.footer||{};
      if(settings.enabled===false){
        // Respect the administrator's disabled setting without leaving a
        // temporary generated footer behind.
        originals.forEach(({host,html,className,ariaLabel,reviewWidgets})=>{
          host.innerHTML=html;
          const placeholders=[...host.querySelectorAll("[data-review-widget]")];
          reviewWidgets.forEach((widget,index)=>{
            if(placeholders[index])placeholders[index].replaceWith(widget);
            else host.appendChild(widget);
          });
          host.className=className;
          if(ariaLabel===null)host.removeAttribute("aria-label");
          else host.setAttribute("aria-label",ariaLabel);
        });
        return;
      }
      originals.forEach(({host,reviewWidgets})=>render(host,settings,site,reviewWidgets));
    } catch(error) {
      // The immediate, lightweight footer remains usable if the API is slow
      // or temporarily unavailable.
      console.warn("[HOMS TECH] Footer settings unavailable; using defaults",error);
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
