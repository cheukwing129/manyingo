(()=>{
 'use strict';
 const button=el('login'),notice=el('notice'),identity=el('identity'),load=el('load');
 let sdk,auth,session=0;
 const message={
  'index-required':'請管理員在 Firestore 為 answerLogs 的 answeredAt 啟用集合群組升序索引，待索引建好後再試。',
  'reduce-window':'超過 5,000 條，未顯示不完整統計。請選較短期間，或改用管理員離線報告。',
  'teacher-required':'此帳戶尚未獲授權。請管理員核對上方 UID、電郵及啟用狀態。設定後按「重新驗證」。',
  'google-required':'請在正式網站使用已驗證的 Google 帳戶登入。',
  'auth/popup-blocked':'瀏覽器封鎖了登入視窗。請允許此網站的彈出式視窗，再按一次登入。',
  'auth/popup-closed-by-user':'登入視窗已關閉。',
  'auth/unauthorized-domain':'請管理員核對 Firebase Authentication 的授權網域 manyingo.pages.dev。',
  'auth/operation-not-allowed':'請管理員在 Firebase Authentication 啟用 Google 登入。'
 };
 async function init(){
  if(auth)return;
  const [app,mod]=await Promise.all([import('https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js'),import('https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js')]);
  const client=app.getApps().find(a=>a.name==='teacher')||app.initializeApp({
  apiKey: "AIzaSyCGhpSFHy3MDf75fhAJtrHTQJoa18SjqAM",
  authDomain: "manyingo.pages.dev",
  projectId: "manjingo-95d9a",
  storageBucket: "manjingo-95d9a.firebasestorage.app",
  messagingSenderId: "653860419855",
  appId: "1:653860419855:web:bd584b431a71a0ca70267a"
},'teacher');
  sdk=mod;
  auth=sdk.initializeAuth(client,{persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver});
 }
 function end(){
  session++;clearReport('報告已清除。');
  identity.textContent='';identity.hidden=el('tools').hidden=el('logout').hidden=true;
  button.hidden=false;button.disabled=false;button.textContent='Google 教師登入';
  notice.textContent='已結束教師查詢。';
  if(auth)sdk.signOut(auth).catch(()=>location.reload());
 }
 async function query(check){
  const job=++session;
  clearReport('尚未載入報告。');
  const stamp=ticket;
  load.disabled=button.disabled=true;
  notice.textContent=check?'正在核對權限…':'正在讀取統計…';
  try{
   const token=await auth.currentUser.getIdToken();
   const res=await fetch('/api/teacher-report?'+(check?'check=1':'days='+el('days').value),
    {headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(30000)});
   const result=await res.json();
   if(job!==session)return;
   if(!res.ok)throw Object.assign(Error(),{code:result.error,status:res.status});
   if(check&&result.authorized!==true)throw Error();
   el('tools').hidden=false;button.hidden=true;
   notice.textContent='教師權限已確認。請選擇統計期間。';
   if(!check&&stamp===ticket){
    if(result.format!=='manyingo-teacher-1'||!result.rows.every(valid))throw Error();
    show(result);
    notice.textContent=result.rows.length?'已載入全站彙總報告。':'期間內暫無達到顯示門檻的題目。';
   }
  }catch(e){
   if(job!==session)return;
   if(check||[401,403].includes(e.status)){
    el('tools').hidden=true;button.hidden=false;button.textContent='重新驗證';
   }
   notice.textContent=message[e.code]||'未能核對權限或讀取統計，請稍後重試。';
  }finally{if(job===session)load.disabled=button.disabled=false}
 }
 button.onclick=async()=>{
  if(auth?.currentUser)return query(true);
  const job=++session;
  button.disabled=true;notice.textContent='正在啟動 Google 登入…';
  try{
   if(!auth)await init();
   const provider=new sdk.GoogleAuthProvider();
   provider.setCustomParameters({prompt:'select_account'});
   const {user}=await sdk.signInWithPopup(auth,provider);
   if(job!==session){await sdk.signOut(auth);return}
   identity.textContent=user.email+'　·　UID '+user.uid;
   identity.hidden=el('logout').hidden=false;
   await query(true);
  }catch(e){
   if(job!==session)return;
   notice.textContent=message[e.code]||'未能登入，請檢查網絡或用獨立瀏覽器重試。';
   button.disabled=false;
  }
 };
 load.onclick=()=>query(false);
 el('days').onchange=()=>{session++;load.disabled=false;clearReport('期間已變更，請重新讀取。');notice.textContent='教師權限已確認。'};
 el('logout').onclick=end;
 window.addEventListener('pagehide',end);
})();
