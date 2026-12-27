const CONFIG={
  blogUrl:"https://dyarrahma.blogspot.com",
  bloggerApiKey:"PUT_YOUR_BLOGGER_API_KEY_HERE",
  supabaseUrl:"https://sghhmkkafgxazyvzpqol.supabase.co",
  supabaseKey:"sb_publishable_3GvEQZ9v3Jkk7Mxkl7grFQ_S13g59y_",
  storageBucket:"residential-documents"
};
const supabaseClient=supabase.createClient(CONFIG.supabaseUrl,CONFIG.supabaseKey);
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const dialog=$("#drawer"); let session=null,profile=null,blog=null;
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[m]));
const dateText=v=>{try{return new Intl.DateTimeFormat("ar-MA",{day:"2-digit",month:"long",year:"numeric"}).format(new Date(v))}catch{return v||""}};
const money=v=>Number(v||0).toLocaleString("ar-MA",{minimumFractionDigits:2,maximumFractionDigits:2})+" د.م";
function open(title,html){$("#dialogTitle").textContent=title;$("#dialogBody").innerHTML=html;dialog.showModal()}
function close(){dialog.close()}
function isStaff(){return ["staff","admin"].includes(profile?.role)}
function authMessage(){return `<div class="empty"><b>تسجيل الدخول مطلوب</b><p>باش تشوف الدفتر الإلكتروني المشترك وتسجل المعلومات، خاصك تدخل بحسابك.</p><button class="btn" id="loginNow">🔐 تسجيل الدخول</button></div>`}
async function loadAuth(){
  const r=await supabaseClient.auth.getSession(); session=r.data.session;
  if(session){const p=await supabaseClient.from("profiles").select("full_name,phone,role,building,apartment,is_active").eq("id",session.user.id).single();profile=p.data||null}
  renderAuth();
  refreshNotifyBadge();
  supabaseClient.auth.onAuthStateChange((_e,s)=>{session=s; setTimeout(loadAuth,0)});
}
function renderAuth(){
  const b=$("#accountBtn"); if(!b)return;
  b.textContent=session?"👤":"🔐"; b.title=session?(profile?.full_name||session.user.email||"الحساب"):"تسجيل الدخول";
  b.onclick=()=>session?accountDialog():loginDialog();
}
function loginDialog(){open("تسجيل الدخول",`<form class="form" id="loginForm"><p class="mini">أدخل بريدك الإلكتروني، وسنرسل لك رابط دخول آمن.</p><label>البريد الإلكتروني<input name="email" type="email" required placeholder="name@example.com"></label><div class="actions"><button class="btn">إرسال رابط الدخول</button></div><div id="loginMsg" class="mini"></div></form>`);$("#loginForm").onsubmit=async e=>{e.preventDefault();const email=e.target.email.value.trim();const {error}=await supabaseClient.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+location.pathname}});$("#loginMsg").textContent=error?error.message:"تم إرسال رابط الدخول إلى بريدك الإلكتروني."}}
async function accountDialog(){open("حسابي",`<div class="record"><b>${esc(profile?.full_name||session.user.email||"المستخدم")}</b><div class="meta">${esc(profile?.role||"resident")} · ${esc(profile?.building||"")} ${esc(profile?.apartment||"")}</div></div><div class="actions"><button class="btn secondary" id="logoutBtn">تسجيل الخروج</button></div>`);$("#logoutBtn").onclick=async()=>{await supabaseClient.auth.signOut();close()}}
async function requireStaff(){if(!session){loginDialog();return false}if(!isStaff()){open("صلاحية التسجيل",`<div class="empty">هذا القسم مخصص للإدارة أو المكلفين بالتسيير. يمكنك مشاهدة المعلومات المنشورة حسب صلاحيات حسابك.</div>`);return false}return true}
async function fetchExpenses(){const {data,error}=await supabaseClient.from("expenses").select("*, documents(id,title,file_name,file_url,mime_type)").order("expense_date",{ascending:false});if(error)throw error;return data||[]}
async function fetchRepairs(){const {data,error}=await supabaseClient.from("maintenance").select("*, documents(id,title,file_name,file_url,mime_type)").order("start_date",{ascending:false});if(error)throw error;return data||[]}
async function fetchDocuments(){const {data,error}=await supabaseClient.from("documents").select("*").order("created_at",{ascending:false});if(error)throw error;return data||[]}
async function fetchDues(){const {data,error}=await supabaseClient.from("monthly_dues").select("*, documents(id,title,file_name,file_url,mime_type)").order("billing_month",{ascending:false});if(error)throw error;return data||[]}
const DUE_LABELS={paid:"مدفوع",partial:"جزئي",unpaid:"غير مدفوع",overdue:"متأخر"};
const monthText=ym=>{if(!ym)return"";const [y,m]=String(ym).split("-");if(!y||!m)return ym;try{return new Intl.DateTimeFormat("ar-MA",{month:"long",year:"numeric"}).format(new Date(Number(y),Number(m)-1,1))}catch{return ym}};
const calcDueStatus=x=>{const due=Number(x.amount_due||0),paid=Number(x.amount_paid||0);if(due>0&&paid>=due)return"paid";if(paid>0&&paid<due)return"partial";return x.status||"unpaid"};
async function updateStats(){
  if(!session){$("#pendingDues").textContent="—";$("#totalExpenses").textContent="—";$("#repairCount").textContent="—";$("#documentCount").textContent="—";return}
  const [e,r,d,du]=await Promise.all([supabaseClient.from("expenses").select("amount"),supabaseClient.from("maintenance").select("id"),supabaseClient.from("documents").select("id"),supabaseClient.from("monthly_dues").select("amount_due,amount_paid")]);
  $("#totalExpenses").textContent=money((e.data||[]).reduce((s,x)=>s+Number(x.amount||0),0));$("#repairCount").textContent=(r.data||[]).length;$("#documentCount").textContent=(d.data||[]).length;
  if(du.error){$("#pendingDues").textContent="—"}else{const rem=(du.data||[]).reduce((s,x)=>s+Math.max(0,Number(x.amount_due||0)-Number(x.amount_paid||0)),0);$("#pendingDues").textContent=money(rem)}
}
function expenseForm(){open("إضافة مصروف",`<form class="form" id="expenseForm"><label>وصف المصروف<input name="title" required placeholder="مثلاً: إصلاح الإنارة"></label><label>التاريخ<input name="date" type="date" required value="${new Date().toISOString().slice(0,10)}"></label><label>المبلغ (درهم)<input name="amount" type="number" min="0" step="0.01" required></label><label>الفئة<select name="category"><option value="general">عام</option><option value="maintenance">صيانة</option><option value="utilities">ماء/كهرباء</option><option value="cleaning">نظافة</option><option value="security">حراسة</option><option value="supplies">مستلزمات</option><option value="other">أخرى</option></select></label><label>المستفيد / الشركة<input name="beneficiary"></label><label>ملاحظات<textarea name="description"></textarea></label><label>البون أو الفاتورة<input name="file" type="file" accept="image/*,.pdf"></label><div class="actions"><button class="btn">حفظ المصروف</button><button class="btn secondary" type="button" id="cancel">إلغاء</button></div></form>`);$("#cancel").onclick=close;$("#expenseForm").onsubmit=saveExpense}
async function saveExpense(e){e.preventDefault();if(!await requireStaff())return;const f=new FormData(e.target);try{const {data,error}=await supabaseClient.from("expenses").insert({title:f.get("title"),expense_date:f.get("date"),amount:Number(f.get("amount")),category:f.get("category"),beneficiary:f.get("beneficiary"),description:f.get("description"),created_by:session.user.id}).select().single();if(error)throw error;const file=e.target.file.files[0];if(file){const doc=await uploadDocument(file,{title:f.get("title"),category:"finance",expense_id:data.id});await supabaseClient.from("expenses").update({document_id:doc.id}).eq("id",data.id)}close();await updateStats();showExpenses()}catch(err){open("خطأ",`<div class="empty">تعذر حفظ المصروف: ${esc(err.message)}</div>`)}}
async function showExpenses(){if(!session){open("دفتر المصاريف",authMessage());$("#loginNow").onclick=loginDialog;return}try{const a=await fetchExpenses();open("دفتر المصاريف",`<div class="actions">${isStaff()?'<button class="btn" id="addExpense">＋ إضافة مصروف</button>':''}</div><p class="mini">الإجمالي المسجل: <b>${money(a.reduce((s,x)=>s+Number(x.amount||0),0))}</b></p><div>${a.length?a.map(x=>`<div class="record"><div class="record-head"><div><div class="record-title">${esc(x.title)}</div><div class="meta">${dateText(x.expense_date)} · ${esc(x.beneficiary||"بدون مستفيد")}</div></div><div class="amount">${money(x.amount)}</div></div><div class="meta">${esc(x.category||"")} ${x.description?"· "+esc(x.description):""}</div>${x.documents?.file_url?`<div class="actions"><button class="btn secondary" data-doc="${x.documents.id}">📎 البون / الفاتورة</button></div>`:""}</div>`).join(""):'<div class="empty">لا توجد مصاريف مسجلة بعد.</div>'}</div>`);if($("#addExpense"))$("#addExpense").onclick=expenseForm;$$('[data-doc]').forEach(b=>b.onclick=()=>downloadDocument(b.dataset.doc))}catch(e){open("دفتر المصاريف",`<div class="empty">${esc(e.message)}</div>`)}}
function repairForm(){open("تسجيل إصلاح",`<form class="form" id="repairForm"><label>وصف الإصلاح<input name="title" required placeholder="مثلاً: تركيب نوافذ العمارة"></label><label>تاريخ البداية<input name="date" type="date" required value="${new Date().toISOString().slice(0,10)}"></label><label>المكان / العمارة<input name="location"></label><label>التكلفة (درهم)<input name="amount" type="number" min="0" step="0.01"></label><label>الحرفي / الشركة<input name="contractor"></label><label>الحالة<select name="status"><option value="scheduled">مبرمج</option><option value="in_progress">جاري</option><option value="completed">مكتمل</option><option value="paused">متوقف</option></select></label><label>التفاصيل<textarea name="description"></textarea></label><label>صورة أو فاتورة<input name="file" type="file" accept="image/*,.pdf"></label><div class="actions"><button class="btn">حفظ الإصلاح</button></div></form>`);$("#repairForm").onsubmit=saveRepair}
async function saveRepair(e){e.preventDefault();if(!await requireStaff())return;const f=new FormData(e.target);try{const {data,error}=await supabaseClient.from("maintenance").insert({title:f.get("title"),description:f.get("description"),location:f.get("location"),start_date:f.get("date"),amount:Number(f.get("amount"))||null,contractor:f.get("contractor"),status:f.get("status"),created_by:session.user.id}).select().single();if(error)throw error;const file=e.target.file.files[0];if(file){const doc=await uploadDocument(file,{title:f.get("title"),category:"repairs",maintenance_id:data.id});await supabaseClient.from("maintenance").update({document_id:doc.id}).eq("id",data.id)}close();await updateStats();showRepairs()}catch(err){open("خطأ",`<div class="empty">تعذر حفظ الإصلاح: ${esc(err.message)}</div>`)}}
async function showRepairs(){if(!session){open("الإصلاحات والأشغال",authMessage());$("#loginNow").onclick=loginDialog;return}try{const a=await fetchRepairs();open("الإصلاحات والأشغال",`<div class="actions">${isStaff()?'<button class="btn" id="addRepair">＋ تسجيل إصلاح</button>':''}</div><div>${a.length?a.map(x=>`<div class="record"><div class="record-head"><div><div class="record-title">${esc(x.title)}</div><div class="meta">${dateText(x.start_date)} · ${esc(x.location||"بدون مكان")}</div></div><span class="badge">${esc(x.status)}</span></div>${x.amount!=null?`<div class="amount">${money(x.amount)}</div>`:""}<div class="meta">${esc(x.contractor||"")}</div>${x.description?`<div class="meta">${esc(x.description)}</div>`:""}${x.documents?.file_url?`<div class="actions"><button class="btn secondary" data-doc="${x.documents.id}">📎 الوثيقة</button></div>`:""}</div>`).join(""):'<div class="empty">لا توجد إصلاحات مسجلة بعد.</div>'}</div>`);if($("#addRepair"))$("#addRepair").onclick=repairForm;$$('[data-doc]').forEach(b=>b.onclick=()=>downloadDocument(b.dataset.doc))}catch(e){open("الإصلاحات والأشغال",`<div class="empty">${esc(e.message)}</div>`)}}
async function uploadDocument(file,meta){if(!session)throw Error("تسجيل الدخول مطلوب");const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");const path=`${session.user.id}/${Date.now()}-${safe}`;const up=await supabaseClient.storage.from(CONFIG.storageBucket).upload(path,file,{upsert:false});if(up.error)throw up.error;const {data,error}=await supabaseClient.from("documents").insert({title:meta.title||file.name,category:meta.category||"other",file_url:path,file_name:file.name,mime_type:file.type,uploaded_by:session.user.id,expense_id:meta.expense_id||null,maintenance_id:meta.maintenance_id||null,visibility:"residents"}).select().single();if(error)throw error;return data}
async function downloadDocument(id){const {data,error}=await supabaseClient.from("documents").select("file_url,file_name,mime_type").eq("id",id).single();if(error||!data)return open("الوثيقة","<div class='empty'>تعذر العثور على الوثيقة.</div>");const s=await supabaseClient.storage.from(CONFIG.storageBucket).createSignedUrl(data.file_url,300);if(s.error)return open("الوثيقة",`<div class='empty'>تعذر فتح الملف: ${esc(s.error.message)}</div>`);window.open(s.data.signedUrl,"_blank","noopener")}
async function showDocuments(){if(!session){open("الوثائق والبونات",authMessage());$("#loginNow").onclick=loginDialog;return}try{const files=await fetchDocuments();open("الوثائق والبونات",`<div class="actions">${isStaff()?'<button class="btn" id="addDoc">＋ رفع وثيقة</button>':''}</div><p class="mini">الوثائق المشتركة محفوظة في التخزين المركزي للمجمع.</p><div>${files.length?files.map(f=>`<div class="record doc"><div class="doc-icon">📄</div><div class="doc-info"><b>${esc(f.title)}</b><small>${esc(f.file_name||"")} · ${dateText(f.created_at)}</small></div><button class="btn secondary" data-doc="${f.id}">فتح</button></div>`).join(""):'<div class="empty">لا توجد وثائق مرفوعة بعد.</div>'}</div>`);if($("#addDoc"))$("#addDoc").onclick=docForm;$$('[data-doc]').forEach(b=>b.onclick=()=>downloadDocument(b.dataset.doc))}catch(e){open("الوثائق والبونات",`<div class="empty">${esc(e.message)}</div>`)}}
function docForm(){open("رفع وثيقة",`<form class="form" id="docForm"><label>اسم الوثيقة<input name="title" required placeholder="مثلاً: بون تركيب النوافذ"></label><label>التصنيف<select name="category"><option value="finance">مالية</option><option value="repairs">إصلاحات</option><option value="minutes">محاضر الاجتماعات</option><option value="law">قوانين</option><option value="other">أخرى</option></select></label><label>الملف<input name="file" type="file" required accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"></label><div class="actions"><button class="btn">رفع الوثيقة</button></div></form>`);$("#docForm").onsubmit=async e=>{e.preventDefault();if(!await requireStaff())return;try{const f=e.target.file.files[0];await uploadDocument(f,{title:e.target.title.value,category:e.target.category.value});close();await updateStats();showDocuments()}catch(err){open("خطأ",`<div class="empty">تعذر رفع الوثيقة: ${esc(err.message)}</div>`)}}}
async function fetchNotifications(){
  if(!session) return [];
  const {data,error}=await supabaseClient.from("notifications").select("id,title,message,type,target_type,target_id,created_at").order("created_at",{ascending:false}).limit(50);
  if(error) throw error;
  return (data||[]).filter(n=>n.target_type==="all" || (n.target_type==="resident" && n.target_id===session.user.id) || (n.target_type==="building" && n.target_id===profile?.building));
}
async function unreadCount(){
  if(!session)return 0;
  const [n,r]=await Promise.all([
    fetchNotifications(),
    supabaseClient.from("notification_reads").select("notification_id").eq("user_id",session.user.id)
  ]);
  const read=new Set((r.data||[]).map(x=>x.notification_id));
  return n.filter(x=>!read.has(x.id)).length;
}
async function refreshNotifyBadge(){
  const b=$("#notifyCount"); if(!b)return;
  try{const c=await unreadCount(); b.textContent=c; b.style.display=c?"inline-block":"none"}catch{b.style.display="none"}
}
async function markNotificationRead(id){
  if(!session)return;
  await supabaseClient.from("notification_reads").upsert({notification_id:id,user_id:session.user.id},{onConflict:"notification_id,user_id"});
}
async function sendNotificationForm(){
  if(!await requireStaff())return;
  open("إرسال إشعار",`<form class="form" id="notifyForm"><label>عنوان الإشعار<input name="title" required placeholder="مثلاً: إعلان جديد"></label><label>الرسالة<textarea name="message" required placeholder="اكتب الرسالة التي ستظهر للسكان"></textarea></label><label>نوع الإشعار<select name="type"><option value="info">معلومة</option><option value="announcement">إعلان</option><option value="event">اجتماع/موعد</option><option value="maintenance">إصلاح</option><option value="urgent">مستعجل</option></select></label><label>إلى من؟<select name="target_type"><option value="all">جميع السكان</option><option value="building">عمارة محددة</option><option value="resident">ساكن محدد</option></select></label><label id="targetWrap" style="display:none">المعرّف المستهدف<input name="target_id" placeholder="مثلاً: رقم العمارة أو UUID الساكن"></label><div class="actions"><button class="btn">إرسال الإشعار</button><button class="btn secondary" type="button" id="cancelNotify">إلغاء</button></div></form>`);
  $("#cancelNotify").onclick=close;
  const sel=$("#notifyForm select[name=target_type]"), wrap=$("#targetWrap"); sel.onchange=()=>wrap.style.display=sel.value==="all"?"none":"block";
  $("#notifyForm").onsubmit=async e=>{e.preventDefault();try{const f=new FormData(e.target);const {error}=await supabaseClient.from("notifications").insert({title:f.get("title"),message:f.get("message"),type:f.get("type"),target_type:f.get("target_type"),target_id:f.get("target_id")||null,created_by:session.user.id});if(error)throw error;close();open("تم الإرسال","<div class='empty'>تم تسجيل الإشعار في مركز الإشعارات. الإرسال إلى شاشة الهاتف (Push) سنفعّله في المرحلة التالية.</div>");}catch(err){open("خطأ",`<div class='empty'>تعذر إرسال الإشعار: ${esc(err.message)}</div>`)}};
}
async function showNotifications(){
  if(!session){open("الإشعارات",authMessage());$("#loginNow").onclick=loginDialog;return}
  try{
    const [items,reads]=await Promise.all([fetchNotifications(),supabaseClient.from("notification_reads").select("notification_id").eq("user_id",session.user.id)]);
    const read=new Set((reads.data||[]).map(x=>x.notification_id));
    open("الإشعارات",`${isStaff()?'<div class="actions"><button class="btn" id="sendNotify">＋ إرسال إشعار</button></div>':''}<div class="mini" style="margin-bottom:10px">مركز إشعارات المجمع — غير المقروء: <b>${items.filter(x=>!read.has(x.id)).length}</b></div><div>${items.length?items.map(x=>`<div class="record" data-notify="${x.id}" style="cursor:pointer;${read.has(x.id)?'opacity:.72':''}"><div class="record-head"><div><div class="record-title">${esc(x.title)}</div><div class="meta">${dateText(x.created_at)} · ${esc(x.type)}</div></div>${read.has(x.id)?'<span class="badge">مقروء</span>':'<span class="badge">جديد</span>'}</div><div class="meta" style="margin-top:8px">${esc(x.message)}</div></div>`).join(""):'<div class="empty">لا توجد إشعارات حالياً.</div>'}</div>`);
    if($("#sendNotify"))$("#sendNotify").onclick=sendNotificationForm;
    $$('[data-notify]').forEach(b=>b.onclick=async()=>{await markNotificationRead(b.dataset.notify);b.style.opacity=".72";b.querySelector(".badge").textContent="مقروء";await refreshNotifyBadge()});
    await refreshNotifyBadge();
  }catch(e){open("الإشعارات",`<div class="empty">تعذر تحميل الإشعارات: ${esc(e.message)}</div>`)}
}

function dueForm(){
  const now=new Date(),ym=now.toISOString().slice(0,7),today=now.toISOString().slice(0,10);
  open("تسجيل واجب شهري",`<form class="form" id="dueForm"><label>اسم الساكن<input name="resident_name" required placeholder="مثلاً: محمد العلمي"></label><label>العمارة<input name="building" placeholder="مثلاً: عمارة A"></label><label>الشقة<input name="apartment" required placeholder="مثلاً: 12"></label><label>الشهر<input name="billing_month" type="month" required value="${ym}"></label><label>الواجب الشهري (درهم)<input name="amount_due" type="number" min="0" step="0.01" required value="200"></label><label>المبلغ المؤدى (درهم)<input name="amount_paid" type="number" min="0" step="0.01" value="0"></label><label>الحالة<select name="status"><option value="unpaid">غير مدفوع</option><option value="paid">مدفوع</option><option value="partial">جزئي</option><option value="overdue">متأخر</option></select></label><label>آخر أجل للأداء<input name="due_date" type="date" value="${today}"></label><label>ملاحظات<textarea name="notes" placeholder="طريقة الأداء أو ملاحظة اختيارية"></textarea></label><label>وصل الأداء (اختياري)<input name="file" type="file" accept="image/*,.pdf"></label><div class="actions"><button class="btn">حفظ الواجب</button><button class="btn secondary" type="button" id="cancelDue">إلغاء</button></div></form>`);
  $("#cancelDue").onclick=()=>showDues();
  $("#dueForm").onsubmit=saveDue;
}
async function saveDue(e){
  e.preventDefault();if(!await requireStaff())return;
  const f=new FormData(e.target);
  const amountDue=Number(f.get("amount_due")||0),amountPaid=Number(f.get("amount_paid")||0);
  let status=f.get("status");
  if(amountDue>0&&amountPaid>=amountDue)status="paid";
  else if(amountPaid>0&&amountPaid<amountDue)status="partial";
  try{
    const {data,error}=await supabaseClient.from("monthly_dues").insert({
      resident_name:f.get("resident_name"),
      building:f.get("building")||null,
      apartment:f.get("apartment"),
      billing_month:f.get("billing_month"),
      amount_due:amountDue,
      amount_paid:amountPaid,
      status,
      due_date:f.get("due_date")||null,
      paid_date:status==="paid"?new Date().toISOString().slice(0,10):null,
      notes:f.get("notes")||null,
      created_by:session.user.id
    }).select().single();
    if(error)throw error;
    const file=e.target.file.files[0];
    if(file){
      const doc=await uploadDocument(file,{title:`وصل واجب ${f.get("billing_month")} - شقة ${f.get("apartment")}`,category:"finance"});
      await supabaseClient.from("monthly_dues").update({document_id:doc.id}).eq("id",data.id);
    }
    close();await updateStats();showDues(f.get("billing_month"),"all");
  }catch(err){open("خطأ",`<div class="empty">تعذر حفظ الواجب الشهري: ${esc(err.message)}</div>`)}
}
async function markDuePaid(id,amountDue){
  if(!await requireStaff())return;
  try{
    const {error}=await supabaseClient.from("monthly_dues").update({amount_paid:Number(amountDue||0),status:"paid",paid_date:new Date().toISOString().slice(0,10)}).eq("id",id);
    if(error)throw error;
    await updateStats();showDues(duesState.month,duesState.status);
  }catch(err){open("خطأ",`<div class="empty">تعذر تحديث حالة الأداء: ${esc(err.message)}</div>`)}
}
const duesState={month:"",status:"all"};
async function showDues(month=duesState.month,status=duesState.status){
  duesState.month=month;duesState.status=status;
  if(!session){open("الواجبات الشهرية",authMessage());$("#loginNow").onclick=loginDialog;return}
  try{
    const all=await fetchDues();
    const list=all.filter(x=>{
      const mOk=!duesState.month||x.billing_month===duesState.month;
      const s=calcDueStatus(x);
      const sOk=duesState.status==="all"||s===duesState.status;
      return mOk&&sOk;
    });
    const scoped=all.filter(x=>!duesState.month||x.billing_month===duesState.month);
    const totalDue=scoped.reduce((s,x)=>s+Number(x.amount_due||0),0);
    const totalPaid=scoped.reduce((s,x)=>s+Number(x.amount_paid||0),0);
    const totalRem=Math.max(0,totalDue-totalPaid);
    const pct=totalDue>0?Math.min(100,Math.round((totalPaid/totalDue)*100)):0;
    const chips=[["all","الكل"],["paid","مدفوع"],["partial","جزئي"],["unpaid","غير مدفوع"],["overdue","متأخر"]];
    open("الواجبات الشهرية",`
      ${isStaff()?'<div class="actions" style="margin-top:0;margin-bottom:8px"><button class="btn" id="addDue">＋ تسجيل واجب شهري</button></div>':''}
      <div class="dues-kpis">
        <div class="dues-kpi"><small>إجمالي الواجبات</small><b>${money(totalDue)}</b></div>
        <div class="dues-kpi paid"><small>المحصّل</small><b>${money(totalPaid)}</b></div>
        <div class="dues-kpi pending"><small>الباقي / الديون</small><b>${money(totalRem)}</b></div>
      </div>
      <div class="dues-progress">
        <div class="dues-progress-head"><span>نسبة التحصيل ${duesState.month?`(${esc(monthText(duesState.month))})`:"(كل الأشهر)"}</span><span>${pct}%</span></div>
        <div class="dues-progress-track"><div class="dues-progress-fill" style="width:${pct}%"></div></div>
      </div>
      <div class="dues-filters">
        <div class="dues-month-row">
          <input type="month" id="dueMonthFilter" value="${esc(duesState.month)}">
          <button class="btn secondary" type="button" id="clearDueMonth">كل الأشهر</button>
        </div>
        <div class="chip-row">${chips.map(([k,l])=>`<button type="button" class="chip ${duesState.status===k?"active":""}" data-due-status="${k}">${l}</button>`).join("")}</div>
      </div>
      <div>${list.length?list.map(x=>{
        const st=calcDueStatus(x),rem=Math.max(0,Number(x.amount_due||0)-Number(x.amount_paid||0));
        return `<div class="record">
          <div class="record-head">
            <div>
              <div class="record-title">${esc(x.resident_name||"ساكن")}${x.apartment?` · شقة ${esc(x.apartment)}`:""}</div>
              <div class="meta">${x.building?esc(x.building)+" · ":""}${esc(monthText(x.billing_month))}${x.due_date?" · الأجل: "+dateText(x.due_date):""}</div>
            </div>
            <span class="badge ${st}">${DUE_LABELS[st]||esc(st)}</span>
          </div>
          <div class="due-breakdown">
            <span>الواجب: <b>${money(x.amount_due)}</b></span>
            <span class="paid-txt">المؤدى: ${money(x.amount_paid)}</span>
            ${rem>0?`<span class="rem-txt">المتبقي: ${money(rem)}</span>`:""}
          </div>
          ${x.notes?`<div class="meta">${esc(x.notes)}</div>`:""}
          <div class="actions">
            ${isStaff()&&st!=="paid"?`<button class="btn paid-btn" data-mark-paid="${esc(x.id)}" data-due-amount="${Number(x.amount_due||0)}">✓ تسجيل الدفع</button>`:""}
            ${x.documents?.file_url?`<button class="btn secondary" data-doc="${esc(x.documents.id)}">📎 الوصل</button>`:""}
          </div>
        </div>`;
      }).join(""):'<div class="empty">لا توجد واجبات شهرية مطابقة للفلتر الحالي.</div>'}</div>
    `);
    if($("#addDue"))$("#addDue").onclick=dueForm;
    $("#dueMonthFilter").onchange=e=>showDues(e.target.value,duesState.status);
    $("#clearDueMonth").onclick=()=>showDues("",duesState.status);
    $$('[data-due-status]').forEach(b=>b.onclick=()=>showDues(duesState.month,b.dataset.dueStatus));
    $$('[data-mark-paid]').forEach(b=>b.onclick=()=>markDuePaid(b.dataset.markPaid,b.dataset.dueAmount));
    $$('[data-doc]').forEach(b=>b.onclick=()=>downloadDocument(b.dataset.doc));
  }catch(e){
    const msg=String(e?.message||"");
    const setupHint=msg.includes("monthly_dues")||e?.code==="42P01"
      ?"لم يتم إنشاء جدول <code>monthly_dues</code> في Supabase بعد. شغّل ملف <code>supabase_monthly_dues.sql</code> داخل SQL Editor لتفعيل هذا القسم."
      :esc(msg);
    open("الواجبات الشهرية",`<div class="empty">${setupHint}</div>`);
  }
}

function info(){open("دفتر ديار الرحمة",`<div class="record"><b>الهدف</b><p class="mini">التطبيق يجمع الواجبات الشهرية والمصاريف والإصلاحات والوثائق في دفتر إلكتروني مشترك يستفيد منه السكان.</p></div><div class="record"><b>الصلاحيات</b><p class="mini">السكان يشاهدون المعلومات المنشورة، بينما الإدارة والمكلفون يمكنهم تسجيل الواجبات والمصاريف والإصلاحات ورفع الوثائق.</p></div>`)}
function nav(n){if(n==="home"){scrollTo({top:0,behavior:"smooth"});return}if(n==="dues")showDues();if(n==="expenses")showExpenses();if(n==="repairs")showRepairs();if(n==="documents")showDocuments();if(n==="notify")showNotifications();if(n==="info")info();if(n==="more")open("المزيد",`<p><a href="${CONFIG.blogUrl}" target="_blank" rel="noopener">🌐 موقع ديار الرحمة</a></p><p>الكراء والشراء مؤجلان للمرحلة الثانية. مركز الإشعارات موجود الآن، وإشعارات الهاتف الفورية سنفعّلها بعد إعداد Push الآمن.</p>`)}
async function loadBlogger(){const key=CONFIG.bloggerApiKey;if(!key||key.includes("PUT_YOUR")){return $("#posts").innerHTML='<div class="empty">الإعلانات من الموقع ستظهر هنا بعد وضع Blogger API Key. الدفتر الإلكتروني المشترك يعمل بشكل مستقل.</div>'}try{const b=await (await fetch(`https://www.googleapis.com/blogger/v3/blogs/byurl?url=${encodeURIComponent(CONFIG.blogUrl)}&key=${encodeURIComponent(key)}`)).json();blog=b;const d=await (await fetch(`https://www.googleapis.com/blogger/v3/blogs/${b.id}/posts?key=${encodeURIComponent(key)}&maxResults=6&fetchBodies=true&orderBy=published`)).json();$("#posts").innerHTML=(d.items||[]).map(p=>`<article class="post"><h3>${esc(p.title)}</h3><div class="date">${dateText(p.published)}</div><div class="excerpt">${esc((p.content||"").replace(/<[^>]*>/g," ").slice(0,160))}</div></article>`).join("")||'<div class="empty">لا توجد منشورات.</div>'}catch(e){$("#posts").innerHTML='<div class="empty">تعذر تحميل مستجدات الموقع حالياً.</div>'}}
$$('[data-nav]').forEach(b=>b.onclick=()=>nav(b.dataset.nav));$$('[data-action="announcements"]').forEach(b=>b.onclick=()=>document.querySelector("#posts")?.scrollIntoView({behavior:"smooth"}));$("#closeDialog").onclick=close;$("#notifyBtn").onclick=showNotifications;loadAuth().then(()=>{updateStats();loadBlogger();refreshNotifyBadge()});
if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
