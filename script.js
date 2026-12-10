/* Smart Solutions website logic — Supabase Auth, Database and Storage */
(() => {
  "use strict";
  const cfg = window.SMART_CONFIG || {};
  const configured = cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes("YOUR-PROJECT") &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
  const db = configured && window.supabase ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY) : null;
  let session = null, products = [], slides = [], settings = {}, activeProduct = null, slideIndex = 0;
  const $ = id => document.getElementById(id);
  const money = n => "₹" + Number(n || 0).toLocaleString("en-IN", {maximumFractionDigits:2});
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const toast = msg => { const el=$("toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2800); };
  const msg = (id,text,error=false) => { const el=$(id); if(el){el.textContent=text;el.classList.toggle("error",error);} };
  const openModal = id => { $(id).classList.add("open"); $(id).setAttribute("aria-hidden","false"); document.body.style.overflow="hidden"; };
  const closeModal = id => { $(id).classList.remove("open"); $(id).setAttribute("aria-hidden","true"); document.body.style.overflow=""; };
  document.querySelectorAll("[data-close]").forEach(el=>el.addEventListener("click",()=>closeModal(el.dataset.close)));
  document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal(m.id)}));
  $("year").textContent = new Date().getFullYear();
  $("menuToggle").addEventListener("click",()=>$("mainNav").classList.toggle("open"));
  document.querySelectorAll(".nav-link").forEach(a=>a.addEventListener("click",()=>{$("mainNav").classList.remove("open");document.querySelectorAll(".nav-link").forEach(x=>x.classList.remove("active"));a.classList.add("active")}));
  $("openAdmin").addEventListener("click",()=>{openModal("adminModal"); if(session) showDashboard();});
  const ready = () => { if(!db){toast("Connect Supabase in config.js to enable live data and admin features.");return false;} return true; };
  const storageUpload = async (file,folder) => {
    if(!file) return null;
    const safe = file.name.toLowerCase().replace(/[^a-z0-9.-]/g,"-");
    const path = `${folder}/${Date.now()}-${safe}`;
    const {error}=await db.storage.from("site-assets").upload(path,file,{upsert:false,contentType:file.type});
    if(error) throw error;
    const {data}=db.storage.from("site-assets").getPublicUrl(path);
    return data.publicUrl;
  };
  async function loadPublic(){
    if(!db){renderProducts();return;}
    const [s,p,sl]=await Promise.all([
      db.from("site_settings").select("*").eq("id",1).maybeSingle(),
      db.from("products").select("*").eq("is_active",true).order("created_at",{ascending:false}),
      db.from("hero_slides").select("*").eq("is_active",true).order("created_at",{ascending:false})
    ]);
    if(s.data){settings=s.data;applySettings();}
    if(p.data)products=p.data;
    if(sl.data)slides=sl.data;
    renderProducts(); renderSlide();
  }
  function applySettings(){
    if(settings.site_name){const words=settings.site_name.trim().split(/\s+/);document.querySelectorAll(".brand-name").forEach(el=>el.innerHTML=`<b>${esc(words[0]||"SMART")}</b> <strong>${esc(words.slice(1).join(" ")||"SOLUTIONS")}</strong>`);}
    if(settings.hero_headline)$("heroTitle").textContent=settings.hero_headline;
    if(settings.hero_description)$("heroDescription").textContent=settings.hero_description;
    if(settings.logo_url)document.querySelectorAll(".brand-mark").forEach(el=>el.innerHTML=`<img src="${esc(settings.logo_url)}" alt="Smart Solutions logo">`);
    if(settings.payment_qr_url)$("paymentQrWrap").innerHTML=`<img src="${esc(settings.payment_qr_url)}" alt="Payment QR code">`;
  }
  function renderProducts(){
    $("productCount").textContent=`${products.length} PRODUCT${products.length===1?"":"S"}`;
    $("productGrid").innerHTML=products.length?products.map(p=>{
      const price=Number(p.offer_price)>0?Number(p.offer_price):Number(p.selling_price);
      const old=Number(p.offer_price)>0&&Number(p.selling_price)>Number(p.offer_price)?`<span class="price-old">${money(p.selling_price)}</span>`:"";
      const discount=old?`<span class="offer-tag">SPECIAL OFFER</span>`:"";
      return `<article class="product-card"><div class="product-image">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}">`:`<div class="product-placeholder"><i class="fa-solid fa-cubes"></i></div>`}${discount}</div><div class="product-body"><h3>${esc(p.name)}</h3><p>${esc(p.description||"A useful digital product from Smart Solutions.")}</p><div class="price-row"><span class="price-now">${money(price)}</span>${old}</div><button class="btn btn-primary buy-btn" data-buy="${esc(p.id)}">Buy Now <i class="fa-solid fa-arrow-right"></i></button></div></article>`;
    }).join(""):`<div class="empty-state"><i class="fa-solid fa-box-open"></i><h3>Products are coming soon</h3><p>Please check back later.</p></div>`;
    document.querySelectorAll("[data-buy]").forEach(b=>b.addEventListener("click",()=>startPurchase(b.dataset.buy)));
  }
  function renderSlide(){
    const media=$("heroMedia");
    if(!slides.length){media.innerHTML="";$("slideCount").textContent="01 / 01";return;}
    if(slideIndex>=slides.length)slideIndex=0;
    const s=slides[slideIndex];
    media.innerHTML=s.media_type==="video"?`<video src="${esc(s.media_url)}" autoplay muted loop playsinline></video>`:`<img src="${esc(s.media_url)}" alt="${esc(s.title||"Hero slide")}">`;
    $("slideCount").textContent=`${String(slideIndex+1).padStart(2,"0")} / ${String(slides.length).padStart(2,"0")}`;
  }
  $("prevSlide").addEventListener("click",()=>{if(slides.length){slideIndex=(slideIndex+slides.length-1)%slides.length;renderSlide();}});
  $("nextSlide").addEventListener("click",()=>{if(slides.length){slideIndex=(slideIndex+1)%slides.length;renderSlide();}});
  function startPurchase(id){
    activeProduct=products.find(p=>String(p.id)===String(id)); if(!activeProduct)return;
    $("purchaseProductId").value=activeProduct.id;$("purchaseTitle").textContent="Purchase product";$("purchaseProductName").textContent=`${activeProduct.name} · ${money(activeProduct.offer_price>0?activeProduct.offer_price:activeProduct.selling_price)}`;
    msg("purchaseMessage","");$("purchaseForm").reset();$("purchaseProductId").value=activeProduct.id;openModal("purchaseModal");
    if(!settings.payment_qr_url)$("paymentQrWrap").innerHTML='<div class="qr-placeholder"><i class="fa-solid fa-qrcode"></i><span>Payment QR not uploaded yet</span></div>';
  }
  $("feedbackForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!ready())return;
    const f=new FormData(e.currentTarget), payload={name:f.get("name").trim(),phone:f.get("phone").trim(),email:f.get("email").trim()||null,message:f.get("message").trim()};
    const {error}=await db.from("feedback").insert(payload);
    if(error){msg("feedbackMessage",error.message,true);return;}
    e.currentTarget.reset();msg("feedbackMessage","Thank you! Your feedback has been submitted.");
  });
  $("purchaseForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!ready())return;
    const p=products.find(x=>String(x.id)===$("purchaseProductId").value);if(!p)return;
    const payload={p_product_id:p.id,p_product_name:p.name,p_customer_name:$("buyerName").value.trim(),p_phone:$("buyerPhone").value.trim(),p_email:$("buyerEmail").value.trim()||null,p_utr:$("buyerUtr").value.trim()};
    const {data,error}=await db.rpc("create_public_order",payload);
    if(error){msg("purchaseMessage",error.message,true);return;}
    $("purchaseForm").reset();$("purchaseProductId").value=p.id;
    msg("purchaseMessage",`Order submitted! Your order code is ${data}. Save this code to check approval and download status.`);
    $("purchaseTitle").textContent="Order request received";
  });
  $("orderCheckForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!ready())return;
    const code=$("checkOrderCode").value.trim().toUpperCase();
    const {data,error}=await db.rpc("check_order_status",{p_order_code:code});
    if(error){$("orderResult").textContent="Could not check order. Please try again later.";return;}
    if(!data||!data.length){$("orderResult").textContent="Order code not found. Please check and try again.";return;}
    const o=data[0];
    if(o.status==="approved"&&o.download_url){$("orderResult").innerHTML=`<strong>Payment approved for ${esc(o.product_name)}.</strong> <a href="${esc(o.download_url)}" target="_blank" rel="noopener noreferrer">Open your download</a>`;}
    else if(o.status==="rejected")$("orderResult").textContent="This order needs attention. Please contact the administrator.";
    else $("orderResult").textContent=`Order ${esc(o.order_code)} is ${o.status==="pending"?"pending payment verification":"being reviewed"}. Please check again later.`;
  });

  $("adminLoginForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!ready())return;
    msg("loginMessage","Signing in...");
    const {data,error}=await db.auth.signInWithPassword({email:$("adminEmail").value.trim(),password:$("adminPassword").value});
    if(error){msg("loginMessage","Login failed. Check your email and password.",true);return;}
    session=data.session;showDashboard();
  });
  async function showDashboard(){
    $("adminLoginForm").hidden=true;$("adminDashboard").hidden=false;$("adminUser").textContent=session?.user?.email||"Signed in";
    await loadAdminData();$("adminTitle").textContent="Admin Dashboard";
  }
  async function loadAdminData(){
    if(!db||!session)return;
    const [s,p,sl,o,f]=await Promise.all([
      db.from("site_settings").select("*").eq("id",1).maybeSingle(),
      db.from("products").select("*").order("created_at",{ascending:false}),
      db.from("hero_slides").select("*").order("created_at",{ascending:false}),
      db.from("orders").select("*").order("created_at",{ascending:false}),
      db.from("feedback").select("*").order("created_at",{ascending:false})
    ]);
    if(s.data){settings=s.data;$("settingName").value=s.data.site_name||"Smart Solutions";$("settingHeadline").value=s.data.hero_headline||"";$("settingDescription").value=s.data.hero_description||"";}
    if(p.data){products=p.data.filter(x=>x.is_active);renderProducts();renderProductAdmin(p.data);}
    if(sl.data){slides=sl.data;renderSlide();renderSlideAdmin(sl.data);}
    if(o.data)renderOrderAdmin(o.data);
    if(f.data)renderFeedbackAdmin(f.data);
  }
  document.querySelectorAll(".admin-tab").forEach(tab=>tab.addEventListener("click",()=>{
    document.querySelectorAll(".admin-tab").forEach(x=>x.classList.toggle("selected",x===tab));
    ["content","products","orders","feedbacks"].forEach(k=>$("panel-"+k).hidden=k!==tab.dataset.tab);
  }));
  $("adminLogout").addEventListener("click",async()=>{await db.auth.signOut();session=null;$("adminDashboard").hidden=true;$("adminLoginForm").hidden=false;$("adminTitle").textContent="Admin Login";$("adminPassword").value="";});
  $("settingsForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!session)return;
    try{
      const updates={id:1,site_name:$("settingName").value.trim(),hero_headline:$("settingHeadline").value.trim(),hero_description:$("settingDescription").value.trim(),updated_at:new Date().toISOString()};
      if($("settingLogo").files[0])updates.logo_url=await storageUpload($("settingLogo").files[0],"branding");
      if($("settingQr").files[0])updates.payment_qr_url=await storageUpload($("settingQr").files[0],"payments");
      const {error}=await db.from("site_settings").upsert(updates);if(error)throw error;
      settings={...settings,...updates};applySettings();msg("adminMessage","Website settings saved.");
    }catch(err){msg("adminMessage",err.message,true);}
  });
  $("slideForm").addEventListener("submit",async e=>{
    e.preventDefault();try{const file=$("slideFile").files[0];const url=await storageUpload(file,"slides");const {error}=await db.from("hero_slides").insert({title:$("slideTitle").value.trim(),media_url:url,media_type:file.type.startsWith("video/")?"video":"image"});if(error)throw error;e.target.reset();toast("Slide uploaded.");await loadAdminData();}catch(err){msg("adminMessage",err.message,true);}
  });
  $("productForm").addEventListener("submit",async e=>{
    e.preventDefault();try{
      const id=$("editProductId").value;const payload={name:$("productName").value.trim(),description:$("productDescription").value.trim(),selling_price:Number($("sellingPrice").value),offer_price:Number($("offerPrice").value||0),drive_url:$("productDrive").value.trim()||null,is_active:true};
      if($("productImage").files[0])payload.image_url=await storageUpload($("productImage").files[0],"products");
      const result=id?await db.from("products").update(payload).eq("id",id):await db.from("products").insert(payload);
      if(result.error)throw result.error;e.target.reset();$("editProductId").value="";toast("Product saved.");await loadAdminData();
    }catch(err){msg("adminMessage",err.message,true);}
  });
  $("resetProduct").addEventListener("click",()=>{$("productForm").reset();$("editProductId").value="";});
  function renderProductAdmin(rows){
    $("productAdminList").innerHTML=rows.map(p=>`<div class="admin-item"><div><b>${esc(p.name)}</b><small>${money(p.selling_price)} · Offer ${money(p.offer_price)} · ${p.is_active?"Active":"Hidden"}</small></div><div class="item-actions"><button data-edit="${p.id}">Edit</button><button data-delete-product="${p.id}">Delete</button></div></div>`).join("")||"<p>No products added yet.</p>";
    document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const p=rows.find(x=>String(x.id)===b.dataset.edit);$("editProductId").value=p.id;$("productName").value=p.name;$("productDescription").value=p.description||"";$("sellingPrice").value=p.selling_price;$("offerPrice").value=p.offer_price||"";$("productDrive").value=p.drive_url||"";});
    document.querySelectorAll("[data-delete-product]").forEach(b=>b.onclick=async()=>{if(confirm("Delete this product?")){const {error}=await db.from("products").update({is_active:false}).eq("id",b.dataset.deleteProduct);if(error)toast(error.message);else loadAdminData();}});
  }
  function renderSlideAdmin(rows){
    $("slideAdminList").innerHTML=rows.map(s=>`<div class="admin-item"><div><b>${esc(s.title||"Hero slide")}</b><small>${esc(s.media_type)} · ${s.is_active?"Active":"Hidden"}</small></div><button data-delete-slide="${s.id}">Remove</button></div>`).join("")||"<p>No slides uploaded.</p>";
    document.querySelectorAll("[data-delete-slide]").forEach(b=>b.onclick=async()=>{const {error}=await db.from("hero_slides").update({is_active:false}).eq("id",b.dataset.deleteSlide);if(error)toast(error.message);else loadAdminData();});
  }
  function renderOrderAdmin(rows){
    $("orderAdminList").innerHTML=rows.map(o=>`<div class="admin-item"><div><b>${esc(o.product_name)} — ${esc(o.customer_name)}</b><small>Code: ${esc(o.order_code)} · Mobile: ${esc(o.phone)} · UTR: ${esc(o.utr)} · Status: ${esc(o.status)}</small></div><div class="item-actions"><button class="approve" data-approve="${o.id}">Approve</button><button data-reject="${o.id}">Reject</button></div></div>`).join("")||"<p>No purchase requests.</p>";
    document.querySelectorAll("[data-approve]").forEach(b=>b.onclick=async()=>{const o=rows.find(x=>String(x.id)===b.dataset.approve);const p=products.find(x=>String(x.id)===String(o.product_id));const url=p?.drive_url||prompt("Paste the verified Google Drive download link:");if(!url)return;const {error}=await db.from("orders").update({status:"approved",download_url:url}).eq("id",o.id);if(error)toast(error.message);else{toast("Order approved.");loadAdminData();}});
    document.querySelectorAll("[data-reject]").forEach(b=>b.onclick=async()=>{const {error}=await db.from("orders").update({status:"rejected",download_url:null}).eq("id",b.dataset.reject);if(error)toast(error.message);else loadAdminData();});
  }
  function renderFeedbackAdmin(rows){$("feedbackAdminList").innerHTML=rows.map(f=>`<div class="admin-item"><div><b>${esc(f.name)} · ${esc(f.phone)}</b><small>${esc(f.email||"No email")}<br>${esc(f.message)}</small></div></div>`).join("")||"<p>No feedback received.</p>";}
  if(db){db.auth.getSession().then(({data})=>{session=data.session;});}
  loadPublic().catch(err=>console.error(err));
})();