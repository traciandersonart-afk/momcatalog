/**
 * The Mom Catalog interaction tracking.
 * Sends only predefined product data and selected options, never visitor input.
 */
(function () {
  "use strict";
  if (window.__mcTrack) return;
  window.__mcTrack = true;

  var products = {
    "4648642431": ["The 2027 AI Vision Board & Party Kit", 9],
    "acoroz": ["Getting the Best Travel Deals with a Bot", 12],
    "akojyt": ["Homeschool Helper Junior High", 9],
    "baqjwr": ["Ranger's Etsy Human-First AI Listing & Disclosure Playbook", 15],
    "boiaqe": ["Homeschool Helper Elementary", 12],
    "bvzamy": ["The Automated Home Playbook", 7],
    "byjvrm": ["The Pet & House Sitter's Helper", 12],
    "cjqbcj": ["Ranger's 3-Minute Grocery & Dinner Team", 9],
    "didac": ["The Car Care Helper", 12],
    "diyrnt": ["Ranger's Etsy Shop Starter Kit", 19],
    "dofszk": ["The Phone-Powered Kitchen", 7],
    "dqasxh": ["The Caregiver's Paperwork Organizer", 14],
    "dzngdr": ["The High School Student Helper", 12],
    "eeouxn": ["The Homeschool Bundle", 27],
    "etsy-back-office-kit": ["Etsy Seller Back Office Kit", 39],
    "eykuba": ["The Main Street Helper", 12],
    "fajiiy": ["The Roommate Peace Treaty", 9],
    "fhvlmg": ["The Journal & Book Helper", 12],
    "fjhyov": ["The Maker's Back Office", 15],
    "free-ai-prompts": ["10 Copy-Paste AI Prompts to Run Your Day", 0],
    "gbugk": ["How to Win an Argument with Your Spouse", 12],
    "gujtdn": ["The ADHD Energy Check-in", 9],
    "gyilnp": ["The Chore Chart Helper", 9],
    "hgmnhq": ["Once-a-Week (or Once-a-Month) Cooking for Busy Families", 12],
    "hlhact": ["Ranger's Usage Thermometer", 7],
    "hmvls": ["Ranger's Homeschool Unit Study & Weekly Plan Builder", 17],
    "hwdven": ["The College Student Helper", 12],
    "ioozkb": ["The In-Law Text Translator", 9],
    "ivflgl": ["Don't Send That Yet", 9],
    "jilkm": ["A Kids' Guide to Bots", 9],
    "jnjamq": ["The Sports Parent's Weekend Helper", 12],
    "kzsmh": ["Is My Partner Cheating?", 12],
    "larbym": ["The Kid Tech & Screen-Time Sanity Guide", 7],
    "liosm": ["Running an Art Business with a Bot", 15],
    "lzvfg": ["Once-a-Week (or Once-a-Month) Cooking for Singles & Couples", 12],
    "mbzbz": ["The Boss Bot Guide", 0],
    "mceooo": ["Taming an Overflowing Inbox with a Bot", 12],
    "mctlzy": ["The Family Command Center", 14],
    "mgfue": ["The ADHD Daily Helper", 12],
    "niegj": ["Who Needs a Therapist When You Have a Bot?", 12],
    "ofebvq": ["The Maker Bundle", 25],
    "oyppu": ["The 2027 AI Vision Board & Party Kit", 9],
    "pngfev": ["Hello, Helper!", 7],
    "pqawmg": ["Doctor Visit Prep", 12],
    "qdqoxo": ["Ranger's IEP & 504 Parent Prep Companion", 19],
    "qnvmkg": ["3-Book Tech Sanity Bundle", 17],
    "qurwpu": ["Ranger's Mom Brain Sunday Reset Kit", 14],
    "rbagjt": ["The Resolution Helper", 12],
    "rtcyip": ["How to Say No Without Writing a Novel", 9],
    "rvgoqrh": ["The Etsy Seller's AI Starter", 0],
    "rwkkuq": ["The Moderation Helper", 12],
    "sswaki": ["Bot Is My Sponsor", 12],
    "tonwe": ["Helping Mom Bundle", 22],
    "tqfnu": ["The Bills Helper", 12],
    "tspvkp": ["Mom & Dad's AI Helper", 12],
    "umcdxc": ["The Scholarship Helper", 12],
    "upjjnq": ["Original Four Guides Bundle", 39],
    "ustcy": ["Ask for the Raise Without Throwing Up", 12],
    "uydufw": ["Paying Off Debt", 12],
    "wsnfdc": ["The Money Pair", 20],
    "wwztcx": ["The Seller's Daily Helper", 15],
    "xuosey": ["The Apology Helper", 9],
    "yfaplv": ["The Family Group Chat Diplomat", 9],
    "yiaev": ["Couples Counseling with a Bot", 12],
    "ykymxp": ["Homeschool Helper High School", 12],
    "zjyez": ["Ranger's Family Debt & Budget Reset Kit", 12],
    "zwenga": ["Ranger's Overwhelmed Brain Task-Breaker Kit", 12]
  };
  window.__mcInviteOnly = !!(document.currentScript && document.currentScript.hasAttribute("data-mc-invite-only"));
  var path = location.pathname.replace(/index\.html$/, "");

  function send(name, params) {
    try {
      if (typeof window.gtag === "function") {
        params.send_to = "G-WKC1BT4HDM";
        window.gtag("event", name, params);
      }
    } catch (e) { /* Analytics must never interrupt the visitor. */ }
  }
  function own(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }
  function slug(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80);
  }
  function hostIs(host, domain) { return host === domain || host.endsWith("." + domain); }
  function element(e) {
    var t = e.target;
    if (t && t.nodeType !== 1) t = t.parentElement;
    return t && t.closest ? t : null;
  }
  function placement(a) {
    var explicit = a.closest("[data-cta-placement]");
    if (explicit) return slug(explicit.getAttribute("data-cta-placement"));
    if (a.closest("footer")) return "footer";
    if (a.closest("header, nav")) return "header";
    if (a.closest(".hero, .mc-hero, [class*='hero']")) return "hero";
    var section = a.closest("section");
    if (section) {
      if (section.id) return slug(section.id);
      var labelled = section.getAttribute("aria-labelledby");
      if (labelled) return slug(labelled.replace(/-h$/, ""));
      var cls = Array.prototype.find.call(section.classList, function (c) { return /^[a-z][a-z0-9_-]*$/i.test(c); });
      if (cls) return slug(cls);
    }
    var card = a.closest("article, .mcb-card, [class*='card']");
    if (card) return card.id ? slug(card.id) : "card";
    return "content";
  }
  function parsePrice(text) {
    if (text == null) return null;
    var cleaned = String(text).replace(/\bsave\s+\$\s*\d+(?:\.\d+)?/ig, "");
    var m = cleaned.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
    return m ? Number(m[1]) : null;
  }
  function linkPrice(a, known) {
    var d = a.getAttribute("data-price");
    if (d !== null && d.trim() !== "") {
      var n = Number(d.replace(/[$,\s]/g, ""));
      if (isFinite(n) && n >= 0) return n;
    }
    var p = parsePrice(a.textContent);
    if (p === null) p = parsePrice(a.getAttribute("aria-label"));
    if (p === null && known) p = known[1];
    return p;
  }
  function provider(url) {
    var h = url.hostname.toLowerCase();
    var list = [
      ["kit.com","kit"],["convertkit.com","kit"],["ck.page","kit"],
      ["mailerlite.com","mailerlite"],["beehiiv.com","beehiiv"],
      ["substack.com","substack"],["buttondown.email","buttondown"],
      ["buttondown.com","buttondown"],["mailchimp.com","mailchimp"],
      ["list-manage.com","mailchimp"],["brevo.com","brevo"],
      ["flodesk.com","flodesk"],["formspree.io","formspree"],
      ["tally.so","tally"],["forms.gle","google_forms"],["gumroad.com","gumroad"]
    ];
    for (var i=0;i<list.length;i++) if (hostIs(h,list[i][0])) return list[i][1];
    if (h === "docs.google.com" && url.pathname.indexOf("/forms") === 0) return "google_forms";
    return "other";
  }
  function trackLink(a) {
    if (a.closest(".mc-invite")) {
      var inviteParams = {
        source_page: location.pathname,
        cta_placement: placement(a),
        link_url: a.href,
        transport_type: "beacon"
      };
      if (typeof window.gtag !== "function" && window.__mcInviteOnly) {
        // Private fill-in forms load analytics only if the visitor clicks this invite.
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("js", new Date());
        window.gtag("config", "G-WKC1BT4HDM", {send_page_view: false});
        var inviteTag = document.createElement("script");
        inviteTag.async = true;
        inviteTag.src = "https://www.googletagmanager.com/gtag/js?id=G-WKC1BT4HDM";
        document.head.appendChild(inviteTag);
      }
      send("invite_click", inviteParams);
      return;
    }
    var url;
    try { url = new URL(a.getAttribute("href"), location.href); } catch (e) { return; }
    if (url.protocol !== "http:" && url.protocol !== "https:") return;
    if (/\.pdf$/i.test(url.pathname)) return;
    var h = url.hostname.toLowerCase();
    var external = h !== location.hostname && h !== "momcatalog.com" && h !== "www.momcatalog.com";
    var opt = a.hasAttribute("data-optin") ? a : a.closest("[data-optin]");
    if (external && (opt || /subscribe|subscription|newsletter/i.test(url.pathname))) {
      var pr = provider(url);
      if (opt) {
        var declared = slug(opt.getAttribute("data-optin"));
        if (declared) pr = declared;
      }
      send("opt_in_click", {provider: pr, source_page: location.pathname});
      return;
    }

    var id = null, checkout = null;
    if (h === "traciwithani.gumroad.com" || h === "gumroad.com" || h === "www.gumroad.com") {
      var g = url.pathname.match(/^\/l\/([^/]+)/);
      if (g) { id = g[1]; checkout = "gumroad"; }
    } else if (hostIs(h,"etsy.com")) {
      var et = url.pathname.match(/\/listing\/(\d+)/);
      if (et) { id = et[1]; checkout = "etsy"; }
    }
    if (!id) return;
    var known = own(products,id) ? products[id] : null;
    var price = linkPrice(a,known);
    var label = (a.textContent || "") + " " + (a.getAttribute("aria-label") || "");
    var markedFree = a.getAttribute("data-free") === "true" || price === 0 ||
      (/\bfree\b/i.test(label) && !(price > 0));
    if (checkout === "gumroad" && known && known[1] === 0) markedFree = true;
    if (checkout === "gumroad" && price === null && !known && path === "/free/") markedFree = true;
    if (checkout === "gumroad" && markedFree) {
      send("free_download_click", {product_id:id, source_page:location.pathname});
      return;
    }
    var name = a.getAttribute("data-product-name") || (known && known[0]);
    if (!name) {
      var card = a.closest("article, .mcb-card, [class*='card']");
      var heading = card && card.querySelector("h2,h3,h4");
      name = heading ? heading.textContent.trim().slice(0,100) : id;
    }
    var params = {
      product_id:id,
      product_name:name,
      currency:"USD",
      checkout_provider:checkout,
      source_page:location.pathname,
      cta_placement:placement(a)
    };
    if (price !== null) params.price = price;
    send("buy_click",params);
  }

  function choice(name, allowed, fallback) {
    var el = document.querySelector('input[type="radio"][name="' + name + '"]:checked');
    var v = el ? el.value : fallback;
    return allowed.indexOf(v) !== -1 ? v : fallback;
  }
  var house = {
    "sunday-reset-out":"sunday_reset",
    "pantry-dinner-out":"pantry_dinner",
    "family-calendar-out":"family_calendar",
    "laundry-zones-out":"laundry_zones",
    "bills-paperwork-out":"bills_paperwork",
    "task-reset-out":"task_reset",
    "homeschool-rhythm-out":"homeschool_rhythm"
  };
  var tools = {
    "/":"homepage",
    "/guides/":"guides",
    "/start-ai/":"start_ai",
    "/free-printables-for-moms/":"free_printables",
    "/tools/ai-chore-chart-generator/":"ai_chore_chart_generator",
    "/tools/etsy-listing-title-helper/":"etsy_listing_title_helper",
    "/tools/ai-grocery-list-generator/":"ai_grocery_list_generator",
    "/tools/prompt-builder/":"prompt_builder"
  };
  function copyInfo(t) {
    var b = t.closest("button");
    if (!b || b.closest(".share-bar, [data-share]") || b.matches("[data-share-copy], .share-copy, .peek-open")) return null;
    var out = b.getAttribute("data-out");
    if (path === "/2027-vision-board/" && b.classList.contains("copy-btn")) {
      if (out === "inv-out") return {
        name:"invite_copy",
        params:{tool_name:"vision_board",vibe:choice("inv-vibe",["cocoa","wine","coffee"],"cocoa")}
      };
      if (out === "vb-out") return {
        name:"prompt_copy",
        params:{
          tool_name:"vision_board",
          mode:choice("vb-mode",["solo","party"],"solo"),
          format:choice("vb-format",["phone","wall","desktop"],"phone"),
          style:choice("vb-style",["vintage","watercolor","editorial","cottage","retro"],"vintage")
        }
      };
    }
    if (path === "/2027-house-systems/" && out && own(house,out)) {
      var params={tool_name:"house_systems",mode:house[out],format:"text",style:"default"};
      if (out === "family-calendar-out") {
        var sel=document.getElementById("family-calendar-where");
        var formats=["paper_calendar","wall_calendar","shared_phone_calendar","whiteboard"];
        if(sel && formats[sel.selectedIndex]) params.format=formats[sel.selectedIndex];
      }
      if (out === "sunday-reset-out") {
        var focus=document.getElementById("sunday-reset-focus");
        var styles=["weekly_plan","clean_kitchen","lunches","laundry","school_papers"];
        if(focus && styles[focus.selectedIndex]) params.style=styles[focus.selectedIndex];
      }
      return {name:"prompt_copy",params:params};
    }
    var isCopy = b.matches(".copy-prompt, [data-copy], #copy-prompt, #copy-fridge, .copy-btn") ||
      (b.closest(".prompt") && /copy|copied/i.test(b.textContent || ""));
    if (!isCopy) return null;
    var tool = own(tools,path) ? tools[path] :
      path.indexOf("/blog/") === 0 ? "blog" :
      path.indexOf("/templates/") === 0 ? "template" :
      path.indexOf("/tools/") === 0 ? "tool" : "guide";
    return {name:"prompt_copy",params:{tool_name:tool,mode:"default",format:"text",style:"default"}};
  }

  var pending = null;
  function finish(info) {
    if (!info || info.sent) return;
    info.sent = true;
    if (pending === info) pending = null;
    send(info.name,info.params);
  }
  function active() {
    return pending && Date.now()-pending.time < 10000 ? pending : null;
  }

  try {
    if (!window.__mcInviteOnly && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      var clipboard=navigator.clipboard;
      var originalWrite=clipboard.writeText;
      clipboard.writeText=function () {
        var info=active();
        var result=originalWrite.apply(clipboard,arguments);
        if (info && result && typeof result.then === "function") {
          result.then(function () { finish(info); },function () {});
        }
        return result;
      };
    }
  } catch (e) {}
  try {
    if (!window.__mcInviteOnly && typeof document.execCommand === "function") {
      var originalExec=document.execCommand;
      document.execCommand=function (command) {
        var info=String(command).toLowerCase()==="copy" ? active() : null;
        var result=originalExec.apply(document,arguments);
        if(info && result) finish(info);
        return result;
      };
    }
  } catch (e) {}

  // Embedded MailerLite signup: count submit clicks only. Never reads the email field.
  var lastOptin = 0;
  function trackOptinSubmit(t) {
    var btn = t.closest("button, input[type='submit']");
    if (!btn) return;
    var type = (btn.getAttribute("type") || (btn.tagName === "BUTTON" ? "submit" : "")).toLowerCase();
    if (type !== "submit") return;
    if (!btn.closest("[data-mc-optin], .ml-embedded")) return;
    var now = Date.now();
    if (now - lastOptin < 1500) return;
    lastOptin = now;
    send("opt_in_click", {provider: "mailerlite", source_page: location.pathname});
  }

  function onClick(e) {
    try {
      if (e.type === "auxclick" && e.button !== 1) return;
      var t=element(e);
      if (!t) return;
      if (window.__mcInviteOnly) {
        var inviteLink = t.closest(".mc-invite a[href]");
        if (inviteLink) trackLink(inviteLink);
        return;
      }
      if (e.type === "click") trackOptinSubmit(t);
      var a=t.closest("a[href]");
      if (a) { trackLink(a); return; }
      if (e.type === "click") {
        pending=copyInfo(t);
        if(pending) pending.time=Date.now();
      }
    } catch (err) {}
  }
  document.addEventListener("click",onClick,true);
  document.addEventListener("auxclick",onClick,true);
})();
