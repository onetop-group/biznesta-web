/**
 * 방문자 통계 (Vercel Web Analytics) — 쿠키 없음 · 손님 화면에는 아무것도 표시하지 않는다.
 * 실제 도메인에서만 켜지고, 관리자·결제 화면은 세지 않는다.
 * 주소의 ?… 와 #… 에는 개인 정보가 들어갈 수 있어 모두 지우고 보낸다.
 */
const CODE = String.raw`(function(){try{
if(!/^(www\.)?biznesta\.com$/.test(location.hostname))return;
window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
window.va('beforeSend',function(e){try{
var u=new URL(e.url);
if(/^\/(admin|review)(\/|$)|^\/book\/[^/]+\/(checkout|complete|pay)(\/|$)/.test(u.pathname))return null;
return Object.assign({},e,{url:u.origin+u.pathname});
}catch(x){return null}});
var s=document.createElement('script');
s.defer=true;s.src='/_vercel/insights/script.js';
document.head.appendChild(s);
}catch(x){}})();`;

export default function WebAnalytics() {
  return <script dangerouslySetInnerHTML={{ __html: CODE }} />;
}
