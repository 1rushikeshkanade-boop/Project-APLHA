/* Paperlight reader: library, PDF pages, text view, settings and bookmarks. */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const CDN='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const lib=window.pdfjsLib, BASE=window.__plCdn?CDN:new URL('./',location.href).href;
if(lib) lib.GlobalWorkerOptions.workerSrc=BASE+'pdf.worker.min.js';
const DOCOPT={cMapUrl:BASE+'cmaps/',cMapPacked:true,standardFontDataUrl:BASE+'standard_fonts/',useWorkerFetch:false,isEvalSupported:false};
const NAT=window.PLNative||null;
const nat=(f,...a)=>{try{NAT&&NAT[f]&&NAT[f](...a)}catch(e){}};
function loadDoc(data){const task=lib.getDocument(Object.assign({data},DOCOPT));let t;
  return Promise.race([task.promise,new Promise((_,rej)=>{t=setTimeout(()=>{try{task.destroy()}catch(e){}rej(new Error('timeout'))},45000)})]).finally(()=>clearTimeout(t))}
const SAMPLE='JVBERi0xLjQKJZOMi54gUmVwb3J0TGFiIEdlbmVyYXRlZCBQREYgZG9jdW1lbnQgKG9wZW5zb3VyY2UpCjEgMCBvYmoKPDwKL0YxIDIgMCBSIC9GMiAzIDAgUiAvRjMgNCAwIFIgL0Y0IDYgMCBSCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9CYXNlRm9udCAvSGVsdmV0aWNhIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMSAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0Jhc2VGb250IC9UaW1lcy1Cb2xkIC9FbmNvZGluZyAvV2luQW5zaUVuY29kaW5nIC9OYW1lIC9GMiAvU3VidHlwZSAvVHlwZTEgL1R5cGUgL0ZvbnQKPj4KZW5kb2JqCjQgMCBvYmoKPDwKL0Jhc2VGb250IC9UaW1lcy1JdGFsaWMgL0VuY29kaW5nIC9XaW5BbnNpRW5jb2RpbmcgL05hbWUgL0YzIC9TdWJ0eXBlIC9UeXBlMSAvVHlwZSAvRm9udAo+PgplbmRvYmoKNSAwIG9iago8PAovQ29udGVudHMgMjMgMCBSIC9NZWRpYUJveCBbIDAgMCA0MTkuNTI3NiA1OTUuMjc1NiBdIC9QYXJlbnQgMjIgMCBSIC9SZXNvdXJjZXMgPDwKL0ZvbnQgMSAwIFIgL1Byb2NTZXQgWyAvUERGIC9UZXh0IC9JbWFnZUIgL0ltYWdlQyAvSW1hZ2VJIF0KPj4gL1JvdGF0ZSAwIC9UcmFucyA8PAoKPj4gCiAgL1R5cGUgL1BhZ2UKPj4KZW5kb2JqCjYgMCBvYmoKPDwKL0Jhc2VGb250IC9UaW1lcy1Sb21hbiAvRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZyAvTmFtZSAvRjQgL1N1YnR5cGUgL1R5cGUxIC9UeXBlIC9Gb250Cj4+CmVuZG9iago3IDAgb2JqCjw8Ci9Db250ZW50cyAyNCAwIFIgL01lZGlhQm94IFsgMCAwIDQxOS41Mjc2IDU5NS4yNzU2IF0gL1BhcmVudCAyMiAwIFIgL1Jlc291cmNlcyA8PAovRm9udCAxIDAgUiAvUHJvY1NldCBbIC9QREYgL1RleHQgL0ltYWdlQiAvSW1hZ2VDIC9JbWFnZUkgXQo+PiAvUm90YXRlIDAgL1RyYW5zIDw8Cgo+PiAKICAvVHlwZSAvUGFnZQo+PgplbmRvYmoKOCAwIG9iago8PAovQ29udGVudHMgMjUgMCBSIC9NZWRpYUJveCBbIDAgMCA0MTkuNTI3NiA1OTUuMjc1NiBdIC9QYXJlbnQgMjIgMCBSIC9SZXNvdXJjZXMgPDwKL0ZvbnQgMSAwIFIgL1Byb2NTZXQgWyAvUERGIC9UZXh0IC9JbWFnZUIgL0ltYWdlQyAvSW1hZ2VJIF0KPj4gL1JvdGF0ZSAwIC9UcmFucyA8PAoKPj4gCiAgL1R5cGUgL1BhZ2UKPj4KZW5kb2JqCjkgMCBvYmoKPDwKL0NvbnRlbnRzIDI2IDAgUiAvTWVkaWFCb3ggWyAwIDAgNDE5LjUyNzYgNTk1LjI3NTYgXSAvUGFyZW50IDIyIDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iagoxMCAwIG9iago8PAovQ29udGVudHMgMjcgMCBSIC9NZWRpYUJveCBbIDAgMCA0MTkuNTI3NiA1OTUuMjc1NiBdIC9QYXJlbnQgMjIgMCBSIC9SZXNvdXJjZXMgPDwKL0ZvbnQgMSAwIFIgL1Byb2NTZXQgWyAvUERGIC9UZXh0IC9JbWFnZUIgL0ltYWdlQyAvSW1hZ2VJIF0KPj4gL1JvdGF0ZSAwIC9UcmFucyA8PAoKPj4gCiAgL1R5cGUgL1BhZ2UKPj4KZW5kb2JqCjExIDAgb2JqCjw8Ci9Db250ZW50cyAyOCAwIFIgL01lZGlhQm94IFsgMCAwIDQxOS41Mjc2IDU5NS4yNzU2IF0gL1BhcmVudCAyMiAwIFIgL1Jlc291cmNlcyA8PAovRm9udCAxIDAgUiAvUHJvY1NldCBbIC9QREYgL1RleHQgL0ltYWdlQiAvSW1hZ2VDIC9JbWFnZUkgXQo+PiAvUm90YXRlIDAgL1RyYW5zIDw8Cgo+PiAKICAvVHlwZSAvUGFnZQo+PgplbmRvYmoKMTIgMCBvYmoKPDwKL0NvbnRlbnRzIDI5IDAgUiAvTWVkaWFCb3ggWyAwIDAgNDE5LjUyNzYgNTk1LjI3NTYgXSAvUGFyZW50IDIyIDAgUiAvUmVzb3VyY2VzIDw8Ci9Gb250IDEgMCBSIC9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+IC9Sb3RhdGUgMCAvVHJhbnMgPDwKCj4+IAogIC9UeXBlIC9QYWdlCj4+CmVuZG9iagoxMyAwIG9iago8PAovT3V0bGluZXMgMTUgMCBSIC9QYWdlTW9kZSAvVXNlTm9uZSAvUGFnZXMgMjIgMCBSIC9UeXBlIC9DYXRhbG9nCj4+CmVuZG9iagoxNCAwIG9iago8PAovQXV0aG9yIChQYXBlcmxpZ2h0KSAvQ3JlYXRpb25EYXRlIChEOjIwMjYxMjE0MTgxMzE2KzA1JzAwJykgL0NyZWF0b3IgKFwodW5zcGVjaWZpZWRcKSkgL0tleXdvcmRzICgpIC9Nb2REYXRlIChEOjIwMjYxMjE0MTgxMzE2KzA1JzAwJykgL1Byb2R1Y2VyIChSZXBvcnRMYWIgUERGIExpYnJhcnkgLSBcKG9wZW5zb3VyY2VcKSkgCiAgL1N1YmplY3QgKFwodW5zcGVjaWZpZWRcKSkgL1RpdGxlIChXZWxjb21lIHRvIFBhcGVybGlnaHQpIC9UcmFwcGVkIC9GYWxzZQo+PgplbmRvYmoKMTUgMCBvYmoKPDwKL0NvdW50IDYgL0ZpcnN0IDE2IDAgUiAvTGFzdCAyMSAwIFIgL1R5cGUgL091dGxpbmVzCj4+CmVuZG9iagoxNiAwIG9iago8PAovRGVzdCBbIDcgMCBSIC9GaXQgXSAvTmV4dCAxNyAwIFIgL1BhcmVudCAxNSAwIFIgL1RpdGxlIChZb3VyIGxpYnJhcnkpCj4+CmVuZG9iagoxNyAwIG9iago8PAovRGVzdCBbIDggMCBSIC9GaXQgXSAvTmV4dCAxOCAwIFIgL1BhcmVudCAxNSAwIFIgL1ByZXYgMTYgMCBSIC9UaXRsZSAoVHVybmluZyBwYWdlcykKPj4KZW5kb2JqCjE4IDAgb2JqCjw8Ci9EZXN0IFsgOSAwIFIgL0ZpdCBdIC9OZXh0IDE5IDAgUiAvUGFyZW50IDE1IDAgUiAvUHJldiAxNyAwIFIgL1RpdGxlIChEaXNwbGF5IHNldHRpbmdzKQo+PgplbmRvYmoKMTkgMCBvYmoKPDwKL0Rlc3QgWyAxMCAwIFIgL0ZpdCBdIC9OZXh0IDIwIDAgUiAvUGFyZW50IDE1IDAgUiAvUHJldiAxOCAwIFIgL1RpdGxlIChUZXh0IHZpZXcpCj4+CmVuZG9iagoyMCAwIG9iago8PAovRGVzdCBbIDExIDAgUiAvRml0IF0gL05leHQgMjEgMCBSIC9QYXJlbnQgMTUgMCBSIC9QcmV2IDE5IDAgUiAvVGl0bGUgKEJvb2ttYXJrcyBhbmQgc2VhcmNoKQo+PgplbmRvYmoKMjEgMCBvYmoKPDwKL0Rlc3QgWyAxMiAwIFIgL0ZpdCBdIC9QYXJlbnQgMTUgMCBSIC9QcmV2IDIwIDAgUiAvVGl0bGUgKEluc3RhbGxpbmcgdGhlIGFwcCkKPj4KZW5kb2JqCjIyIDAgb2JqCjw8Ci9Db3VudCA3IC9LaWRzIFsgNSAwIFIgNyAwIFIgOCAwIFIgOSAwIFIgMTAgMCBSIDExIDAgUiAxMiAwIFIgXSAvVHlwZSAvUGFnZXMKPj4KZW5kb2JqCjIzIDAgb2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXSAvTGVuZ3RoIDIzNgo+PgpzdHJlYW0KR2FzSzYwYjhqaSYtXyIqXlooNWZAVkpJQ0FYITxFIz5IZ2oyR2Q2UTVxMzxCSFhlb08tQzdzKWg5MSFUIVdrLiRXV1I5LjwoXVtiM15JTWA2IUcmQSJzdVErU1xVJj9YNC9EbjNdOFooKDs9Mzs2JTgsNDprdHVLOyJkbShMRWAiJlJxOFJRITdiMGs+Wy1sbF9xOElDXUsra1VSZSsjbD5zVSFCa01fJEZUJ2JcTlNjM2kjW2otV2RfYjleYllTZkNea0xlXkFtZXFyUl0kcyU7a1UtbzBOalxJY2NNWmhCIUlGbGk9XDRNfj5lbmRzdHJlYW0KZW5kb2JqCjI0IDAgb2JqCjw8Ci9GaWx0ZXIgWyAvQVNDSUk4NURlY29kZSAvRmxhdGVEZWNvZGUgXSAvTGVuZ3RoIDc2NQo+PgpzdHJlYW0KR2F0bThiQVEmZyZBN2xqazMqU2AsM2lVaWtjSk5NKmVMKzgiO0YjSWRSbXNuT1VBWSlpUC4kOix1MHNnOElySz9gJUpTVl0vKHNnKGJuR1I8V2hpamA1UyFsODVNMlU9ZDVWbWBhdVtkbkk0LmBOaGFqLz1QUXRLaVpjTjZcajtMUSozYCxuVSY5VzhddFxhIkdkcyRAT184Qm0nX3JadFlkZXRFJyYtQE1EQHFZV0Q0ZFFAI2g6VDImZ1hfMFA2P1dgVDRZQ21lXXBkNkhpZV1lKiROTURSZz05UGpZS0YzK29KbSU9RjFtaTdaPVdCUF0pYjVaVSZsUG5vQFAiYUlVYTJOYjNtRUNILlZNI0ddLCtFWXBtNS43LElSRSg6Y0JhXkkrXylcJ25Rb1k8RVpvZmVtImReVV5yLzc+XCJAMmFNSiIyUylFY1tBLkYpUGE8TUA8QDs5YFktIjZeLVxUQEVaW1RRbDlfWCJHJVczSThrIzMyLCNqby1iYXA/aT1WRF1oInQ0WS5QXV9wXlteNkIsJm9OZVpPMD1tN0ArQi4tMWFeSklwS2FFQT9DSSE1J00jQGxPRFxEXDYhRUBMNikjV15NXjJMMzY9RmM3MUMiXjFmR1NgTFpvWDlwb1s1SEZhXWRxUEtuSkBwU04zQCpwNWRLP1tGb0hMQmZiUzthWlo9VCovPE5dcC11TGxhLSdwQzQ3dEk1aEdTRy5ZI2dXKGE/KGNSPVptRUdPNC5XRGJpN2gpNGc+QkopcT9gSW0jSUk/Vm5AVzAocC5MKDNUaEYwLic2YEVvYTh1SHAobztcViJsITxhYm91UlIici9XYDlzOy5sRURLcyZGJWpfbVR0OTpxLEtsNGlsLzwjcydiL1RwcyNXY1AraU0lQlY3MmQxbWdFbGMzIjQsWTg7REsjZG4pcjhfN0wqUVU8LDReQUI6LDsmMCs6ZjRBSEtBczlgJTxXcEMvKjddTSlPOF1ZR24rKk1oMyY8SC5eQilAVUZTbH4+ZW5kc3RyZWFtCmVuZG9iagoyNSAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCA3MjIKPj4Kc3RyZWFtCkdhdG04NGBCKC8nXHJYO0RLSDhBK1hMIWpkQVs7PFdDbTNsU1NAPWtATyUhRDc5QXVuMDFhY1FTTSlYJSJSMiZdSGdnQWohPWZVJVQoTipdVyxSKTorPlFuWExrNkE/SWM0cUk4RyolUjw5QSNxO0FNY1VOOEg/PW5obV1TZVVWNjEiaz1cbz9mU1NtYEcmQ042NURUKW1VVjAjPT9PNiImdEEnXFZaZmooXi0tLGY4RWRQVykpPDgmYVxtbztDQEAtPy9ZJFFpNENgaGI5aTJWYS5ZWio2UzY2MSkmYDdkREFgT0ZMMzMhMTduYV1HcjI2JHUrOGlfUWJpLSFjWE40TDFiPylpamstU2QyU08pYFUuZCpqVksmMWgiQ1NiODM7JTc/dUlXRkh0TURiX2lCUztFZCE3Ok0qdW5NbUlda21UPlBTaFJYUklVcjU2VEgoPTE0VWVvOXFZPlhial5bXDA5c0NeYE9ybThzPkBIaipCaC5PUVc8UC1URFtCN0ouVWxTJ0VDOmg/OVM4V3RAWj5NYVxnTSZBaTBWaCdwOEs7NGsrYiciUypPXEpqWWFCcz4mSDxkV0xNZTltY2YhTGtSaDw7LVouUVApUiVsSls5YmZRVGdKVjBnKDxUXmB1RkFQSEpeLWVBQkBWZTshJ0hTalFVM2pmJVMuaUlsUVI5LktacHVbY0FaTDMmbDVgKzcvdSleSWFqX1dJRls+QSxTMVk/YyJGQFxXMGBYJSFyXCU6am5DMilnV2YuYiVERTFgJThhQG1cKWI+TjVyaj5xbkBUXlBZcjJPNltibltfTnImLEFCci50XzMocUNgM2VqaHBiczBdWHVrYDMxc0lqa25XSlZfT2xhUVo5X2Rla1UsTkxHKmJeNEkwKWNzRGU/XjE8M0hUI1NVZEVtN1BAaj9cKUNYcmNINWxHRkYtajMoPjdaWEFWRE5HY34+ZW5kc3RyZWFtCmVuZG9iagoyNiAwIG9iago8PAovRmlsdGVyIFsgL0FTQ0lJODVEZWNvZGUgL0ZsYXRlRGVjb2RlIF0gL0xlbmd0aCA3MDIKPj4Kc3RyZWFtCkdhc0lkYkFRJmcmQTdsamszKlNANjtqJVpwWFohMzA3PXQhSj1vRDk/Q09WNjtCXWJkcnFoOmhTMGhxXz9cbFxoQFYuPSNqQnVCUnEvKEs6VTs/WE8jOF8mU2kzSkdYXj5pdWJiJ2YrbERSM2dHWUtcLiMiS1JIPFFTU28oVlQyZWY1XV9rR0BwNkpkKk9rKURQcTM7Pz0mWkwpa2okLUNjUT5bTyxGL1JgcktOIVpVUnRtIyNhV0RiWERuKlZLVjs9ayJIKFVaRmEtNiVvb19hOUlaZ04/NzxLYDlpJm9PP243ZVdWO19VJSRuPW0iXkhyZCNxQEpqbWBNbDZxRmZhWDBPLCx0Wzk8SW1WPDpCQjBsYkUrWWBEVzxJTTI1LC9gZ1xDOiZXMEpbLVpRbTE0QyxtcVlMOzIrX2RLSi9ZKGNCLGc6TGw5JzdBbmtPIVowXnBGZ01oYVFEUW1ubSdRJ2FUaFcvRiNSVm5JYE4ibS9UWTdbKW0nTVomQjNqNG9LJ0dEKyReNDgoVU80LkBVOVFHZzcmWVEjKlw2RjQ4TSxwLTU2RSIuI2IvYUhtZmxWNmhtcmcwbEJCbSxGdC91VVNoVlpePG4ocnVLc1VRQkEwTDs1RCJTcXA5aS9gWGhKRlxhXSVrQWVWUSkjRl1eJnFOQWZQSlcoP1VeKFdmOjozTGdeMyVdPW1nSGxSWV48RScqczItYGhYO1BIbTc6OE5BcnVNNVs4TEIrT2E0LCZQSCJkKlpVayFeVyJ0UiIxajxab2hsazxxXVdURzZeJ2clRzcoaiRDWTpGamJzcTVNdSlDKiJQKHVdR0ZbVDcnLV1KWTdvMHRDUUIkYEpKX3MlTFo7PWhHQlhQLV1iM2lwNnMuXk00RTFSV2srdElaJlF1c15BPEwzSGBfZSZNakA+dDBlb1YjNEN+PmVuZHN0cmVhbQplbmRvYmoKMjcgMCBvYmoKPDwKL0ZpbHRlciBbIC9BU0NJSTg1RGVjb2RlIC9GbGF0ZURlY29kZSBdIC9MZW5ndGggNjQ3Cj4+CnN0cmVhbQpHYXRuIjpRTnNZJkI0LDonXm8uI2FQLUlFTUEkOEE2PjBGZ2d0Y00oKF9TbkxdOjRPTk82ajtKXUBxKlQ+Y1BrJEhMSypzVkFwIVFoI0VbJ25APz9qTDRfdUVDQEVLQjpqZzE0QGM/MlhYU2pwXz05ImxmOydCQ29SLj5LVS1wYzZqUkQpJlkkY1JKRXA6KikpLG9QLFYlXGwvMjsiZmcmKEY/ZUUvajFoUzA5Ii9kJFxNTnFnSS1qYiRQVz5oYkNdRic6UWhTMmY4I15gOFhlUCRPMF5OJzMkZEc7SUZtREZvQUNLJ01AKmR0YzwjIkdAYCVbTG1fPFFcJTBVRlZWW0EmaS4iS150Y0RbWlddP1htOjN1QjBvUUAnXlsoVCRNMiNRbmQ6SlhJMkxFJio5ZVM0RGcpby5INFwoZTFKVTw8NmlLL1FLJS9sJklJWjg+SlJnb1NCWCNeQz4hMC9BdCpDWztkZ2JwLDlGIj1kaHE5WkdmVTJQOCFOVlYiK09GPiQ0dDQlQmtDWGhjYUkqclgzNV1uaTVfcG0uNHNIbSgxTDtQYG0uPSIyMiVmMitXdSEhTl0qNDNcZ04naE5wWVVVaj0lOSYjNSpUb1JPSSZqIUUlP0g6ImEhJTpKNj0kSURANTBTOmRNQycrJDpDbnJpQzppcyE/NGZRViEvaytBWCRwdXJZXjw+VW9ZZSphUS9fbCUiYyohZFFEa2A5YHBhNTleaCpUQFJRSzdsPEU2Z2FAVGJMTUk5NipOWmFPOUtHMShOcWIidWY3LFNkN3NjZ04iK2syV0slM0hsXVc4Q0trWjJKJkAvcypTXDgzUXM4bixuYC0uM05LOyVjK1w9YGZ+PmVuZHN0cmVhbQplbmRvYmoKMjggMCBvYmoKPDwKL0ZpbHRlciBbIC9BU0NJSTg1RGVjb2RlIC9GbGF0ZURlY29kZSBdIC9MZW5ndGggNTI0Cj4+CnN0cmVhbQpHYXRuIWMjVFI1Jjs5TDc3R2xcLlBwZDdOKispWFY1MzkjSmRMLT1DN2A3Yj9QKSw9MmhcK1J1UEtNM18wLC05IkZTQzA4ISFlOkhTa1RhTi1zV2tYNms2VllPQSYhc2lmRDZaXSM4PjVGKkBMYyguWChLMDNLYF1DWkgsLmEuaUQ6RlYiLXFOQkxnTS45V0AvImo8NkRLcjMyYWhSMTtlVj1mcj9XU3VUUShRTSljQzdRVTQuODJvTz5oaDxKbGE+VVJCWS1QUW0yTCpeaTluOkIvPTU2VCdicjYzMUM1NVFxXEdudUcrbyVuZy1EbUJPU05WdEZoZz8uIVJWSVEpclM/WjZvPDFubm8uZkhxaSFoTVdKUVVZIiNUOlFAZWQrL1NOVlxnOGFHcVhFNi90NktoUCxcWV9cI3I+dGMyLDRlUl9bWG1VITxwIWdURDY1TE4oVHFgdCIwaCxmPDdMWXQ8NChANHVdXlxVbyNlRERXMjZaU1dVSWtHTDshKEZjNzkqQUU4amQ5Xk5GWk5ZL1s9YjIlKz84U2dsSSEqa1RRKiIzI0opI3I7MWdNVVZrLCNSNCo9TSRGN0ZeWlEma2QpOGFUdCs5KkEybUtxOylMcVJsQWpRa1hTKVVLYClxMzVlQFZKa3FESUwkNSxsZm44bjYsUVY8cFtOJStyI0A7b0lqIlVVVEV+PmVuZHN0cmVhbQplbmRvYmoKMjkgMCBvYmoKPDwKL0ZpbHRlciBbIC9BU0NJSTg1RGVjb2RlIC9GbGF0ZURlY29kZSBdIC9MZW5ndGggNDk1Cj4+CnN0cmVhbQpHYXNKTWQ7SVxdJ1NjKVQnYFsiJS48UFpEaic2Y1ZXX0pyMzxVZ0dOSzU5MFg+VGV0JHAoSl8uWj4rL20mMzonQXBbXls6NVg9cXA6VmIhXGY9KUhZVGM2N0JgUjArT2tIO21LTl9NLWlXcjVrblZbODxgLm1gSjpOMilrPVkyPyIkNy8laUZIUzFVX11SZiFgYFJeYkw1OEVwcj4nMEFKb2ohVTZuLjRbckppcyMuUUBZLzRMPzQqTTx1W21obT5RSFkqJlplPlRBZjZHRjE+PVpqTz9tTU5bUEIwZHNfOjYmclxea2tTLl0hQk0xZEhtWFhsUmlsM0o6Tio9J0JnK0csOiJcPksmJUtYVC9lKixWYCtnIidxM1lzVkpfM19NUyVELGRMPE82QkNZOzhHaDFDITxGNEYjOnQ/ZkI7SUhsbnAwLV91VFVaJ0J0NkFxX1hHQ2UqYV8uVUI8aDs8ZmYsKSctR2UxdSRsJkQ2KC4iTT8hTWxCRCJdW04qTFBaMlFiVV8vcGUlSydWZVpTPGRKKWZZaSJnWkVuWzhxJypJJStfWHUsY1c8X1VZX1M5QkIjODlWOk8tJlJyW0NWRj1maT5jWmlxPUVYUzlrU0s7ODBnZElvIz0kVlVvYTVASiViT01JNGdAZlBnfj5lbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCAzMAowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwNjEgMDAwMDAgbiAKMDAwMDAwMDEyMiAwMDAwMCBuIAowMDAwMDAwMjI5IDAwMDAwIG4gCjAwMDAwMDAzMzcgMDAwMDAgbiAKMDAwMDAwMDQ0NyAwMDAwMCBuIAowMDAwMDAwNjUyIDAwMDAwIG4gCjAwMDAwMDA3NjEgMDAwMDAgbiAKMDAwMDAwMDk2NiAwMDAwMCBuIAowMDAwMDAxMTcxIDAwMDAwIG4gCjAwMDAwMDEzNzYgMDAwMDAgbiAKMDAwMDAwMTU4MiAwMDAwMCBuIAowMDAwMDAxNzg4IDAwMDAwIG4gCjAwMDAwMDE5OTQgMDAwMDAgbiAKMDAwMDAwMjA4MSAwMDAwMCBuIAowMDAwMDAyMzY3IDAwMDAwIG4gCjAwMDAwMDI0NDEgMDAwMDAgbiAKMDAwMDAwMjUzNCAwMDAwMCBuIAowMDAwMDAyNjQxIDAwMDAwIG4gCjAwMDAwMDI3NTEgMDAwMDAgbiAKMDAwMDAwMjg1NSAwMDAwMCBuIAowMDAwMDAyOTcwIDAwMDAwIG4gCjAwMDAwMDMwNzAgMDAwMDAgbiAKMDAwMDAwMzE2OSAwMDAwMCBuIAowMDAwMDAzNDk2IDAwMDAwIG4gCjAwMDAwMDQzNTIgMDAwMDAgbiAKMDAwMDAwNTE2NSAwMDAwMCBuIAowMDAwMDA1OTU4IDAwMDAwIG4gCjAwMDAwMDY2OTYgMDAwMDAgbiAKMDAwMDAwNzMxMSAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9JRCAKWzw1MzUxMGZkNTBiYmNhNWVhNWMwZTJhYjlkMDVjNGU0ND48NTM1MTBmZDUwYmJjYTVlYTVjMGUyYWI5ZDA1YzRlNDQ+XQolIFJlcG9ydExhYiBnZW5lcmF0ZWQgUERGIGRvY3VtZW50IC0tIGRpZ2VzdCAob3BlbnNvdXJjZSkKCi9JbmZvIDE0IDAgUgovUm9vdCAxMyAwIFIKL1NpemUgMzAKPj4Kc3RhcnR4cmVmCjc4OTcKJSVFT0YK';

/* ---------- small storage ---------- */
const LS={get(k,d){try{const v=localStorage.getItem('pl.'+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem('pl.'+k,JSON.stringify(v))}catch(e){}}};
const DEF={theme:'white',bright:100,warm:0,autoNight:false,mode:'page',font:'literata',size:5,lh:1,margin:1,align:'justify',fit:'page',anim:true,awake:true,clock:true,prog:0};
const S=Object.assign({},DEF,LS.get('settings',{}));
const saveS=()=>LS.set('settings',S);
const V=Object.assign({view:'home',filter:'all',sort:'recent',list:false,shelves:false,free:false},LS.get('ui',{}));
const saveV=()=>LS.set('ui',{view:V.view,filter:V.filter,sort:V.sort,list:V.list,shelves:V.shelves,free:V.free});
const FONTS={literata:['Literata','Literata,Georgia,serif'],classic:['Classic serif','Georgia,"Times New Roman",serif'],sans:['Inter','Inter,system-ui,sans-serif'],hyper:['Hyperlegible','"Atkinson Hyperlegible",Verdana,sans-serif']};
const SIZES=[14,15,16,17,18,20,22,24,27,30];
const LHS=[1.35,1.6,1.9], TMARG=[14,26,44], PMARG=[0,8,20];

/* ---------- book database (IndexedDB, memory fallback) ---------- */
const DB={db:null,ok:false,mem:{books:new Map(),files:new Map(),stories:new Map(),answers:new Map(),days:new Map(),sets:new Map(),photos:new Map(),garden:new Map(),notes:new Map()},
  async open(){try{this.db=await new Promise((res,rej)=>{const r=indexedDB.open('paperlight',6);r.onupgradeneeded=()=>{for(const n of ['books','files','stories','answers','days','sets','photos','garden','notes'])if(!r.result.objectStoreNames.contains(n))r.result.createObjectStore(n,{keyPath:'id'})};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();res(r.result)};r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'))});this.ok=true}catch(e){this.ok=false}},
  tx(st,mode,fn){return new Promise((res,rej)=>{const t=this.db.transaction(st,mode);const q=fn(t.objectStore(st));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
  async all(st='books'){if(this.ok){try{return await this.tx(st,'readonly',s=>s.getAll())||[]}catch(e){}}return [...this.mem[st].values()]},
  async put(st,v){if(this.ok){try{await this.tx(st,'readwrite',s=>s.put(v));return true}catch(e){console.warn(e)}}this.mem[st].set(v.id,v);return false},
  async get(st,id){if(this.ok){try{const r=await this.tx(st,'readonly',s=>s.get(id));if(r)return r}catch(e){}}return this.mem[st].get(id)},
  async del(st,id){this.mem[st].delete(id);if(this.ok){try{await this.tx(st,'readwrite',s=>s.delete(id))}catch(e){}}}
};
let books=[];
const R={book:null,pdf:null,page:1,screen:0,screens:1,frac:null,outline:[],texts:new Map(),cache:new Map(),tok:0,stok:0,t0:0,open:false};

/* ---------- toast & dialog ---------- */
let tt;function toast(m,ms=2600){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);if(ms)tt=setTimeout(()=>t.classList.remove('on'),ms)}
function ask(text,yes='Remove'){return new Promise(res=>{const d=$('#dlg');$('#dlgT').textContent=text;$('#dlgY').textContent=yes;d.hidden=false;$('#dlgN').focus();const done=v=>{d.hidden=true;$('#dlgY').onclick=$('#dlgN').onclick=null;res(v)};$('#dlgY').onclick=()=>done(true);$('#dlgN').onclick=()=>done(false)})}

/* ---------- reading speed & progress helpers ---------- */
const SPD=LS.get('speed',{avg:75,n:0});
function fmtT(sec){if(sec==null)return null;const m=Math.round(sec/60);if(m<1)return 'less than a minute';if(m<60)return m+' min';const h=Math.floor(m/60),r=m%60;return h+' h'+(r?' '+r+' min':'')}
const left=pages=>SPD.n>=4?fmtT(Math.max(0,pages)*SPD.avg):null;
function pctOf(b){if(b.finished)return 100;if(!b.pages)return 0;return clamp(Math.round(((b.page||1)-1+(b.frac||0))/b.pages*100),0,100)}
function hue(s){let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))%360;return h}
function coverHTML(b){return b.cover?`<img class="cv" src="${esc(b.cover)}" alt="" loading="lazy">`:`<div class="cv gen" style="--h:${hue(b.title)}"><span>${esc(b.title)}</span></div>`}

/* ---------- library views ---------- */
const ICON={dots:'<svg class="i" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/></svg>',grid:'<svg class="i" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/></svg>',list:'<svg class="i" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'};
function cardHTML(b){const p=pctOf(b);const badge=b.finished?'<span class="done">Read</span>':(!b.opened?'<span class="new">New</span>':'');
  const sub=b.finished?'Finished':(!b.opened?(b.pages+' pages'):p+'% read');
  return `<div class="card"><button class="open" data-open="${esc(b.id)}" aria-label="Open ${esc(b.title)}">${coverHTML(b)}${badge}</button>${b.opened&&!b.finished?`<div class="bar"><i style="width:${p}%"></i></div>`:''}<div class="t">${esc(b.title)}</div><div class="s">${b.author?`<span class="by">${esc(b.author)}</span>`:''}${sub}</div><button class="dots" data-menu="${esc(b.id)}" aria-label="Options for ${esc(b.title)}">${ICON.dots}</button></div>`}
function emptyNode(){return $('#tEmpty').content.cloneNode(true)}
const HILL='<svg class="hill" viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 26C90 0 310 0 400 26V60H0z"/></svg>';
/* The scene on top of Home: Glim and the book being read, standing on the same hill. */
const homeScene=(say,book='')=>`<div class="hm-scene"><p class="hm-say">${esc(say)}</p><div class="hm-row"><div class="hm-glim" aria-hidden="true">${window.Glim?window.Glim.svg('happy'):''}</div>${book}</div>${HILL}</div>`;
function homeLine(b){const p=pctOf(b);if(b.finished)return 'You finished this one! What shall we read next?';if(!b.opened)return 'A new book! Shall we open it together?';if(p>=90)return 'Almost at the end. I can hardly wait!';if(p>=50)return 'More than halfway! Where were we?';return `Page ${b.page||1} is waiting for us.`}
function renderHome(){const el=$('#homeBody');el.replaceChildren();
  const free=window.PLFree?window.PLFree.homeHTML():'';
  if(!books.length){el.innerHTML=homeScene('Hello, I am Glim! Bring me a book and I will hold the light.')+'<div class="gd-sheet"></div>';el.lastChild.append(emptyNode(),goalNode());el.lastChild.insertAdjacentHTML('beforeend',free);paintGoal();return}
  const reading=books.filter(b=>b.opened&&!b.finished).sort((a,b)=>b.opened-a.opened);
  const cur=reading[0]||[...books].sort((a,b)=>b.added-a.added)[0];
  const p=pctOf(cur),pl=(cur.pages||0)*(1-p/100),tl=left(pl);
  let h=homeScene(homeLine(cur),`<button class="hm-book" data-open="${esc(cur.id)}" aria-label="Open ${esc(cur.title)}">${coverHTML(cur)}</button>`)+`<div class="gd-sheet"><div class="hm-now"><h2>${esc(cur.title)}</h2>${cur.author?`<p>${esc(cur.author)}</p>`:''}<span class="pg"><i style="width:${p}%"></i></span><div class="nums"><span>Page ${cur.page||1} of ${cur.pages}</span><b>${p}%</b></div>${tl&&!cur.finished?`<p>${tl} left in this book</p>`:''}<button class="btn gold" data-open="${esc(cur.id)}">${cur.opened?'Keep reading':'Start reading'}</button></div><div id="readGoal"></div>`;
  const others=reading.slice(1,12);
  if(others.length)h+=`<h2 class="sec">Also reading</h2><div class="shelf">${others.map(cardHTML).join('')}</div>`;
  const recent=[...books].sort((a,b)=>b.added-a.added).filter(b=>b!==cur&&!others.includes(b)).slice(0,12);
  if(recent.length)h+=`<h2 class="sec">Recently added <button data-view="lib">See library</button></h2><div class="shelf">${recent.map(cardHTML).join('')}</div>`;
  el.innerHTML=h+free+'</div>';paintGoal()}
const goalNode=()=>Object.assign(document.createElement('div'),{id:'readGoal'}),paintGoal=()=>{if(window.PLGarden)window.PLGarden.paintRead()};
/* ---------- shelves by subject. A science subject lets Ask read formulas and figures from the page picture by default. ---------- */
let subjects=LS.get('subjects',[]);const saveSubjects=()=>LS.set('subjects',subjects);
const IDEAS=[['Physics',1],['Chemistry',1],['Biology',1],['Maths',1],['Psychology',1],['Technology',1],['Economics',0],['Business',0],['Power and people',0],['History',0],['Philosophy',0]];
const isScience=b=>!!(b&&b.subject&&(subjects.find(s=>s.name===b.subject)||{}).science);
const bookCount=n=>`${n} book${n===1?'':'s'}`;
/* Each subject has a plant that grows as its books are read. */
const shelfPlant=(name,L)=>{const F=window.Flowers;if(!F)return '';const part=L.length?L.reduce((a,b)=>a+pctOf(b),0)/L.length/100:0;return F.svg(F.stage(['tulip','sunflower','lily','hibiscus','lavender','poppy','rose'][Math.max(0,subjects.findIndex(s=>s.name===name))%7],part>=.95?1:part))};
function shelvesHTML(){const row=(name,L,mine)=>`<section class="subj"><h2 class="sec">${mine?shelfPlant(name,L):''}<span>${esc(name)}<small>${bookCount(L.length)}</small></span>${mine?`<button data-sj="edit" data-name="${esc(name)}" aria-label="Edit ${esc(name)}">Edit</button>`:''}</h2><div class="shelf">${L.map(cardHTML).join('')}${mine?`<button class="addc" data-sj="add" data-name="${esc(name)}" aria-label="Add a book to ${esc(name)}"><svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Add a book</button>`:''}</div></section>`;
  const by=n=>books.filter(b=>(b.subject||'')===n).sort((a,b)=>(b.opened||b.added)-(a.opened||a.added)),none=by('');
  return `${subjects.length?'':'<p class="note" style="margin:0 0 14px">Make a shelf for each subject you want to understand, then add its books.</p>'}<button class="btn" data-sj="new">New subject</button>${subjects.map(s=>row(s.name,by(s.name),true)).join('')}${none.length?row('No subject yet',none):''}`}
let sjBook=null,sjOld=null; /* the book waiting for a subject; the subject being edited */
function editSubject(old,book){sjOld=old||null;sjBook=book||null;const s=subjects.find(x=>x.name===old)||{name:'',science:false},have=new Set(subjects.map(x=>x.name.toLowerCase()));
  $('#menuBody').innerHTML=`<form id="sjForm"><div class="cv-h">${old?'Edit subject':'New subject'}</div><input id="sjName" class="fld" maxlength="40" autocomplete="off" placeholder="Name of the subject" aria-label="Name of the subject" value="${esc(s.name)}">
    ${old?'':`<div class="chips">${IDEAS.filter(([n])=>!have.has(n.toLowerCase())).map(([n,k])=>`<button type="button" class="chip" data-sj="idea" data-name="${n}" data-sci="${k}">${n}</button>`).join('')}</div>`}
    <div class="sw"><span>Science or maths<small>When you ask about a page, its formulas and figures are read too</small></span><button type="button" class="tg" id="sjSci" role="switch" data-sj="sci" aria-checked="${!!s.science}" aria-label="Science or maths"></button></div>
    <button class="btn cv-go">Save</button>${old?`<button type="button" class="mi red" data-sj="del">Remove this shelf</button>`:''}</form>`;openSheet('menuSheet')}
function chooseSubject(id){const b=books.find(x=>x.id===id);if(!b)return;if(!subjects.length){editSubject(null,b);return}
  $('#menuBody').innerHTML=`<div class="cv-h">Subject for ${esc(b.title)}</div>${[...subjects.map(s=>s.name),''].map(n=>`<button class="mi" data-sj="set" data-id="${esc(id)}" data-name="${esc(n)}" aria-pressed="${(b.subject||'')===n}"><span style="flex:1">${esc(n||'No subject')}</span>${(b.subject||'')===n?'✓':''}</button>`).join('')}<button class="mi" data-sj="newfor" data-id="${esc(id)}">New subject…</button>`;openSheet('menuSheet')}
async function setSubject(b,name){b.subject=name;await DB.put('books',b)}
async function saveSubject(){const name=$('#sjName').value.replace(/\s+/g,' ').trim(),science=$('#sjSci').getAttribute('aria-checked')==='true';if(!name){toast('Give the subject a name');return}
  if(subjects.some(s=>s.name!==sjOld&&s.name.toLowerCase()===name.toLowerCase())){toast('You already have that subject');return}
  const s=subjects.find(x=>x.name===sjOld);if(s){for(const b of books.filter(b=>b.subject===s.name))await setSubject(b,name);s.name=name;s.science=science}else subjects.push({name,science});
  saveSubjects();if(sjBook)await setSubject(sjBook,name);closeSheets();renderLibrary()}
function renderLib(){const fin=books.filter(b=>b.finished).length;$('#libCount').textContent=books.length?`${bookCount(books.length)}${fin?`, ${fin} finished`:''}`:'No books yet';
  const free=window.PLFree&&window.PLFree.count,tab=V.free&&free?'free':V.shelves?'1':'';
  const seg=`<div class="seg" style="flex:1 0 100%">${[['','All books'],['1','By subject'],...(free?[['free','Free library']]:[])].map(([k,l])=>`<button data-sj="view" data-on="${k}" aria-pressed="${tab===k}">${l}</button>`).join('')}</div>`;
  if(tab==='free'){$('#libTools').innerHTML=seg;window.PLFree.paint($('#libBody'));return}
  if(V.shelves&&books.length&&!$('#q').value.trim()){$('#libTools').innerHTML=seg;$('#libBody').innerHTML=shelvesHTML();return}
  const F=[['all','All'],['unread','Unread'],['reading','In progress'],['done','Finished']];
  $('#libTools').innerHTML=(books.length||free?seg:'')+F.map(([k,l])=>`<button class="chip" data-filter="${k}" aria-pressed="${V.filter===k}">${l}</button>`).join('')+`<span class="sp"></span><select class="sel" id="sortSel" aria-label="Sort books"><option value="recent">Recent</option><option value="title">Title</option><option value="progress">Progress</option><option value="added">Date added</option></select><button class="ico" data-list="0" aria-label="Cover view" aria-pressed="${!V.list}">${ICON.grid}</button><button class="ico" data-list="1" aria-label="List view" aria-pressed="${V.list}">${ICON.list}</button>`;
  $('#sortSel').value=V.sort;
  const q=$('#q').value.trim().toLowerCase();
  let L=books.filter(b=>V.filter==='all'||(V.filter==='unread'&&!b.opened&&!b.finished)||(V.filter==='reading'&&b.opened&&!b.finished)||(V.filter==='done'&&b.finished));
  if(q)L=L.filter(b=>(b.title+' '+(b.author||'')+' '+(b.name||'')).toLowerCase().includes(q));
  const srt={recent:(a,b)=>(b.opened||b.added)-(a.opened||a.added),title:(a,b)=>a.title.localeCompare(b.title),progress:(a,b)=>pctOf(b)-pctOf(a),added:(a,b)=>b.added-a.added}[V.sort];
  L.sort(srt);
  const el=$('#libBody');
  if(!books.length){el.replaceChildren(emptyNode());return}
  el.innerHTML=L.length?`<div class="grid${V.list?' list':''}">${L.map(cardHTML).join('')}</div>`:`<p class="none">No books match.</p>`}
function renderLibrary(){renderHome();renderLib();renderMore()}
function setView(v){V.view=v;saveV();document.body.dataset.view=v;for(const id of ['home','lib','day','garden','more'])$('#v-'+id).hidden=id!==v;if(v==='day'&&window.PLDaily)window.PLDaily.paint();if(window.PLGarden)window.PLGarden.shown(v);for(const b of document.querySelectorAll('#nav button'))b.setAttribute('aria-current',b.dataset.view===v?'page':'false');scrollTo(0,0);skyBars()}
/* The sky over every page follows the clock: day, sunrise or sunset, night. */
const skyNow=(h=new Date().getHours())=>h>=7&&h<17?'day':h>=19||h<5?'night':'dusk',SKY={day:'#6cc4f5',dusk:'#5a4bb0',night:'#17174d'};
/* On the main screens the phone's bottom bar lies on the tab bar, not on the sky. */
const tabBar=()=>matchMedia('(prefers-color-scheme:dark)').matches?'#0e0f11':'#ffffff';
function skyBars(){const k=skyNow();document.body.dataset.sky=k;if(R.open)return;const m=document.querySelector('meta[name=theme-color]');if(m)m.content=SKY[k];nat('bars',SKY[k],tabBar())}
setInterval(()=>{if(document.body.dataset.sky!==skyNow())skyBars()},60000);

/* ---------- settings controls (used in the Aa sheet and the Settings tab) ---------- */
const AATABS=[['themes','Themes'],['font','Font'],['layout','Layout'],['more','More']];
const pr=(k,v)=>`data-k="${k}" data-v="${v}" aria-pressed="${String(S[k])===String(v)}"`;
const tg=(k,t,s)=>`<div class="sw"><span>${t}${s?`<small>${s}</small>`:''}</span><button class="tg" role="switch" data-t="${k}" aria-checked="${!!S[k]}" aria-label="${esc(t)}"></button></div>`;
function aaHTML(tab){const txt=S.mode==='text';
  if(tab==='themes')return `<div class="lab">Theme</div><div class="themes">${[['white','White','#fff','#111'],['sepia','Sepia','#f4e8cc','#4b3a26'],['green','Green','#d6ead4','#1d3320'],['black','Black','#000','#ddd']].map(([v,l,bg,fg])=>`<button ${pr('theme',v)}><b style="background:${bg};color:${fg};width:46px;height:34px;border-radius:8px;display:flex;align-items:center;justify-content:center;border:1px solid rgba(128,128,128,.35)">Aa</b>${l}</button>`).join('')}</div>
    <div class="lab">Brightness</div><div class="rng"><svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/></svg><input type="range" min="25" max="100" data-r="bright" value="${S.bright}" aria-label="Brightness"><svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></svg></div>
    <div class="lab">Warmth</div><div class="rng"><svg class="i" viewBox="0 0 24 24"><path d="M12 3v12"/><circle cx="12" cy="18" r="3"/></svg><input type="range" min="0" max="100" data-r="warm" value="${S.warm}" aria-label="Warmth"><svg class="i" viewBox="0 0 24 24" style="color:#e07b1f"><path d="M12 3v12"/><circle cx="12" cy="18" r="3" fill="currentColor"/></svg></div>
    <div style="margin-top:12px">${tg('autoNight','Night switch','Black theme from 7 pm to 6 am, automatically')}</div>`;
  if(tab==='font')return `<div class="lab">View</div><div class="seg"><button ${pr('mode','page')}>Page · original</button><button ${pr('mode','text')}>Text · resizable</button></div>
    <p class="hint">${txt?'Text view lays the words out again for your screen, so the font settings below apply.':'Page view shows the PDF exactly as printed. Switch to Text to change font and size.'}</p>
    <div class="${txt?'':'dis'}"><div class="lab">Font</div><div class="fonts">${Object.entries(FONTS).map(([k,[n,ff]])=>`<button ${pr('font',k)} style="font-family:${esc(ff)}">${n}</button>`).join('')}</div>
    <div class="lab">Size</div><div class="size"><button class="az" data-step="-1" aria-label="Smaller text" style="font-size:14px">A</button><div class="dotsz">${SIZES.map((_,i)=>`<button data-k="size" data-v="${i+1}" aria-pressed="${S.size===i+1}" aria-label="Size ${i+1}" class="${i+1<=S.size?'on':''}"><i></i></button>`).join('')}</div><button class="az" data-step="1" aria-label="Larger text" style="font-size:22px">A</button></div></div>`;
  if(tab==='layout')return `<div class="${txt?'':'dis'}"><div class="lab">Line spacing</div><div class="seg">${['Compact','Normal','Loose'].map((l,i)=>`<button ${pr('lh',i)}>${l}</button>`).join('')}</div>
    <div class="lab">Alignment</div><div class="seg"><button ${pr('align','left')}>Left</button><button ${pr('align','justify')}>Justified</button></div></div>
    <div class="lab">Margins</div><div class="seg">${['Narrow','Normal','Wide'].map((l,i)=>`<button ${pr('margin',i)}>${l}</button>`).join('')}</div>
    <div class="${txt?'dis':''}"><div class="lab">Page fit</div><div class="seg"><button ${pr('fit','page')}>Whole page</button><button ${pr('fit','width')}>Fit width</button></div><p class="hint">Fit width makes small print bigger; scroll down a tall page, then tap to turn.</p></div>`;
  return `<div class="lab">Reading progress</div><div class="seg" style="flex-wrap:wrap">${['Page','Percent','Chapter time','Book time','None'].map((l,i)=>`<button ${pr('prog',i)} style="flex:1 0 30%">${l}</button>`).join('')}</div>
    <div style="margin-top:14px">${tg('anim','Page turn animation')}${tg('awake','Keep screen on while reading')}${tg('clock','Show clock')}</div>`}
function paintAa(){const b=$('#aaBody'),t=$('#aaSheet').dataset.tab||'themes';$('#aaTabs').innerHTML=AATABS.map(([k,l])=>`<button role="tab" data-aatab="${k}" aria-selected="${k===t}">${l}</button>`).join('');b.innerHTML=aaHTML(t)}
function renderMore(){$('#moreAa').innerHTML=AATABS.map(([k,l])=>`<h2 class="sec"><img class="ic" src="art/i-${{themes:'palette',font:'letter',layout:'layout',more:'gear'}[k]}.webp" alt="">${l}</h2><div class="box">${aaHTML(k)}</div>`).join('');paintDev()}
function repaintControls(){if($('#aaSheet').classList.contains('on'))paintAa();if(!$('#v-more').hidden)renderMore()}

/* device box: storage + install */
let bip=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e;paintDev()});
async function paintDev(){const el=$('#moreDev');if(!el)return;
  const standalone=!!NAT||matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches||navigator.standalone;
  let est='';try{if(navigator.storage&&navigator.storage.estimate){const e=await navigator.storage.estimate();est=`${(e.usage/1048576).toFixed(1)} MB used`}}catch(e){}
  const ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  el.innerHTML=`<div class="sw"><span>${books.length} book${books.length===1?'':'s'} stored here<small>${est||'Books stay in this browser on this device.'}${DB.ok?'':' · This browser is not keeping files, so books last only until you close it.'}</small></span></div>
  <div class="sw"><span>${standalone?'Installed as an app':'Install as an app'}<small>${NAT?'Paperlight for Android. Open any PDF from Files, WhatsApp or Downloads with Paperlight to add it.':standalone?'Opens full screen from your home screen and works offline.':ios?'In Safari tap Share, then Add to Home Screen.':'In Chrome open the ⋮ menu and choose Install app (or Add to Home screen).'}</small></span>${bip&&!standalone?'<button class="btn" id="instBtn" style="height:40px;padding:0 16px">Install</button>':''}</div>`}

/* ---------- applying settings ---------- */
const isNight=()=>{const h=new Date().getHours();return h>=19||h<6};
const effTheme=()=>S.autoNight&&isNight()?'black':S.theme;
let lastLayoutKey='';
function applyLook(){const r=$('#reader'),th=effTheme();r.dataset.rt=th;
  if(NAT){$('#dim').style.opacity=0;nat('brightness',R.open?Math.max(.01,(S.bright-25)/75):-1)}
  else $('#dim').style.opacity=((100-S.bright)/100*0.75).toFixed(3);
  $('#warm').style.opacity=(S.warm/100*0.42).toFixed(3);
  r.style.setProperty('--ff',FONTS[S.font][1]);r.style.setProperty('--fs',SIZES[S.size-1]+'px');r.style.setProperty('--lh',LHS[S.lh]);r.style.setProperty('--al',S.align);
  $('#clock').hidden=!S.clock;r.style.setProperty('--ck',S.clock?'24px':'0px');r.style.setProperty('--ft',S.prog===4?'12px':'30px');
  const m=document.querySelector('meta[name=theme-color]'),tc=R.open?({white:'#ffffff',sepia:'#f4e8cc',green:'#d6ead4',black:'#000000'})[th]:SKY[skyNow()];if(m)m.content=tc;nat('bars',tc,R.open?tc:tabBar());document.documentElement.style.background=document.body.style.background=R.open?tc:'';
  wake()}
async function settingChanged(k){saveS();applyLook();repaintControls();
  if(!R.open)return;
  if(['mode','font','size','lh','margin','align','fit','clock','prog'].includes(k)){const f=curFrac();if(k==='mode'||k==='fit'||k==='margin')R.cache.clear();R.screen=0;R.frac=f;await render(0)}
  updateUI()}

/* ---------- reader ---------- */
let wl=null;
async function wake(){if(NAT){nat('keepAwake',!!(S.awake&&R.open));return}try{if(document.featurePolicy&&!document.featurePolicy.allowsFeature('screen-wake-lock'))return;if(S.awake&&R.open&&document.visibilityState==='visible'&&navigator.wakeLock){if(!wl){wl=await navigator.wakeLock.request('screen');wl.addEventListener('release',()=>{wl=null})}}else if(wl){const w=wl;wl=null;await w.release()}}catch(e){wl=null}}
document.addEventListener('visibilitychange',()=>{wake();if(document.visibilityState==='hidden'&&R.open)saveProgress(true)});

async function openBook(id){const b=books.find(x=>x.id===id);if(!b)return;
  if(!lib){toast('The reader needs a connection the first time it loads. Connect once and try again.',4000);return}
  const r=$('#reader');r.hidden=false;R.open=true;nat('immersive',true);$('#spin').hidden=false;$('#sheet').replaceChildren();$('#cols').replaceChildren();
  $('#rTitle').textContent=b.title;applyLook();
  if(location.hash!=='#reading')location.hash='reading';
  const f=await DB.get('files',id);
  if(!f){closeReader();toast("This book's file is no longer on this device.");return}
  try{if(R.pdf)R.pdf.destroy();R.pdf=await loadDoc(new Uint8Array(f.data.slice(0)))}catch(e){console.error(e);closeReader();toast(e&&e.message==='timeout'?'This PDF took too long to open.':'This PDF could not be opened'+(e&&e.name==='PasswordException'?' (it is password-protected).':'.'),4000);return}
  R.book=b;R.texts.clear();R.cache.clear();R.outline=[];
  R.page=clamp(b.page||1,1,R.pdf.numPages);R.frac=b.frac||0;R.screen=0;
  if(b.pages!==R.pdf.numPages)b.pages=R.pdf.numPages;
  b.opened=Date.now();DB.put('books',b);
  const sl=$('#slider');sl.max=R.pdf.numPages;
  r.classList.remove('ui');
  await render(0);$('#spin').hidden=true;R.t0=Date.now();
  loadOutline().then(updateUI);updateUI();wake()}
function closeReader(){if(!R.open)return;if(window.PLStories)window.PLStories.onClose();if(window.PLAsk)window.PLAsk.onClose();trackTime();saveProgress(true);R.open=false;closeSheets();nat('immersive',false);
  $('#reader').hidden=true;$('#reader').classList.remove('ui','bm');$('#gotoF').hidden=true;
  R.tok++;R.stok++;if(R.pdf){R.pdf.destroy();R.pdf=null}R.cache.clear();R.texts.clear();R.book=null;
  applyLook();renderLibrary();dispatchEvent(new Event('pl-closed'));if(location.hash==='#reading')history.back()}
addEventListener('hashchange',()=>{if(location.hash!=='#reading'&&R.open)closeReader()});

function stageBox(){const st=$('#stage'),cs=getComputedStyle(st);return{W:st.clientWidth,H:st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom)}}
/* The clock and progress sit in the empty band around a page. Hide them when the page needs that space. */
function placeFurniture(space){const tight=S.mode==='page'&&space<44;$('#reader').classList.toggle('tight',tight)}
async function scaleFor(n){const pg=await R.pdf.getPage(n),vp=pg.getViewport({scale:1}),{W,H}=stageBox(),m=PMARG[S.margin],w=W-2*m;
  const sc=S.fit==='width'?w/vp.width:Math.min(w/vp.width,H/vp.height);return{pg,vp,sc}}
async function drawPage(n){const{pg,vp,sc}=await scaleFor(n);const key=n+'|'+sc.toFixed(4);
  if(R.cache.has(key))return R.cache.get(key);
  let dpr=Math.min(window.devicePixelRatio||1,2.5);while(vp.width*vp.height*sc*sc*dpr*dpr>14e6&&dpr>1)dpr-=.25;
  const v=pg.getViewport({scale:sc*dpr}),c=document.createElement('canvas');c.width=Math.floor(v.width);c.height=Math.floor(v.height);
  const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:ctx,viewport:v}).promise;
  const out={c,w:vp.width*sc,h:vp.height*sc,n};R.cache.set(key,out);
  for(const [k,o] of R.cache)if(Math.abs(o.n-R.page)>2)R.cache.delete(k);
  return out}
async function renderPage(dir){const tok=++R.tok,n=R.page;
  $('#flow').hidden=true;$('#stage').hidden=false;
  let o;try{o=await drawPage(n)}catch(e){console.error(e);return}
  if(tok!==R.tok)return;
  const sh=$('#sheet'),{H}=stageBox();sh.style.width=o.w+'px';sh.style.height=o.h+'px';sh.style.marginTop=Math.max(0,(H-o.h)/2)+'px';placeFurniture((H-o.h)/2);
  o.c.style.width=o.w+'px';o.c.style.height=o.h+'px';const t=document.createElement('div');t.id='tint';sh.replaceChildren(o.c,t);
  $('#stage').scrollTop=0;anim(sh,dir);
  setTimeout(async()=>{for(const p of [n+1,n-1])if(tok===R.tok&&p>=1&&p<=R.pdf.numPages){try{await drawPage(p)}catch(e){}}},60)}
function anim(el,dir){if(!S.anim||!dir)return;el.classList.remove('turnN','turnP');void el.offsetWidth;el.classList.add(dir>0?'turnN':'turnP')}

/* text view: rebuild paragraphs from the PDF's text */
function buildText(items){const lines=[];let cur=null;
  for(const it of items){if(it.str===undefined)continue;const x=it.transform[4],y=it.transform[5],h=Math.abs(it.transform[3])||it.height||10;
    if(!it.str.trim()){continue}
    if(cur&&Math.abs(y-cur.y)<=Math.max(2,Math.min(h,cur.h)*0.45)&&x>=cur.minx-2){cur.p.push({x,s:it.str,w:it.width||0});cur.h=Math.max(cur.h,h)}
    else{cur={y,h,minx:x,p:[{x,s:it.str,w:it.width||0}]};lines.push(cur)}}
  for(const l of lines){l.p.sort((a,b)=>a.x-b.x);let s='',end=null;for(const p of l.p){if(end!==null&&p.x-end>l.h*0.12&&!/\s$/.test(s)&&!/^\s/.test(p.s))s+=' ';s+=p.s;end=p.x+p.w}l.t=s.replace(/\s+/g,' ').trim();l.x=l.p[0].x;l.r=end}
  let L=lines.filter(l=>l.t);
  L=L.filter((l,i)=>!((i===0||i===L.length-1)&&/^[\divxlc\s.\-–—]{1,8}$/i.test(l.t)));
  const plain=L.map(l=>l.t).join(' ');
  if(!L.length)return{html:'',plain:''};
  const srt=a=>[...a].sort((p,q)=>p-q),hs=srt(L.map(l=>l.h)),mh=hs[hs.length>>1],rs=srt(L.map(l=>l.r)),maxR=rs[Math.floor(rs.length*.85)],xs=srt(L.map(l=>l.x)),minX=xs[Math.floor(xs.length*.1)];
  const P=[];let p=null;
  for(let i=0;i<L.length;i++){const l=L[i],pv=L[i-1],head=l.h>mh*1.22&&l.t.length<120;let brk=!p||head!==p.head;
    if(!brk){const gap=pv.y-l.y;if(gap<0||gap>pv.h*1.9)brk=true;else if(!head&&pv.r<maxR-mh*3)brk=true;else if(!head&&l.x>minX+mh*.9&&pv.x<=minX+mh*.5)brk=true}
    if(brk){p={head,t:l.t,ind:l.x>minX+mh*.9};P.push(p)}else{p.t=/[A-Za-z]-$/.test(p.t)&&/^[a-z]/.test(l.t)?p.t.slice(0,-1)+l.t:p.t+' '+l.t}}
  const html=P.map(q=>q.head?`<h3>${esc(q.t)}</h3>`:`<p${q.ind?'':' class="ni"'}>${esc(q.t)}</p>`).join('');
  return{html,plain}}
async function pageText(n){if(R.texts.has(n))return R.texts.get(n);const pg=await R.pdf.getPage(n),tc=await pg.getTextContent(),t=buildText(tc.items);R.texts.set(n,t);return t}
function layoutCols(){const fl=$('#flow'),cols=$('#cols'),M=TMARG[S.margin],cw=fl.clientWidth-2*M;
  cols.style.width=cw+'px';cols.style.marginLeft=M+'px';cols.style.columnWidth=cw+'px';cols.style.columnGap=2*M+'px';cols.style.transform='none';
  R.step=cw+2*M;R.screens=Math.max(1,Math.round((cols.scrollWidth+2*M)/R.step))}
function placeCols(dir){const cols=$('#cols');cols.style.transition=S.anim&&dir?'transform .22s ease':'none';cols.style.transform=`translateX(${-R.screen*R.step}px)`}
async function renderText(dir,toEnd){const tok=++R.tok,n=R.page;$('#stage').hidden=true;$('#flow').hidden=false;placeFurniture(99);
  let t;try{t=await pageText(n)}catch(e){t={html:'',plain:''}}
  if(tok!==R.tok)return;
  const cols=$('#cols');cols.innerHTML=t.html||`<div class="notext"><p>This page has no text to lay out. It is probably a scanned image or a picture.</p><button data-k="mode" data-v="page">Show the original page</button></div>`;
  try{await document.fonts.ready}catch(e){}
  if(tok!==R.tok)return;
  layoutCols();
  if(toEnd)R.screen=R.screens-1;else if(R.frac!=null){R.screen=clamp(Math.floor(R.frac*R.screens+1e-6),0,R.screens-1)}
  R.screen=clamp(R.screen,0,R.screens-1);R.frac=null;placeCols(0);anim(cols,dir)}
async function render(dir,toEnd){if(!R.pdf)return;if(S.mode==='text')await renderText(dir,toEnd);else{R.screens=1;R.screen=0;R.frac=null;await renderPage(dir)}updateUI()}
function curFrac(){return S.mode==='text'&&R.screens>1?R.screen/R.screens:0}

async function go(n,dir=0,toEnd=false){if(!R.pdf)return;trackTime();n=clamp(n,1,R.pdf.numPages);R.page=n;R.screen=0;R.frac=null;await render(dir,toEnd);saveProgress()}
function next(){if(!R.pdf)return;if(S.mode==='text'&&R.screen<R.screens-1){trackTime();R.screen++;placeCols(1);updateUI();saveProgress();return}
  if(R.page<R.pdf.numPages)go(R.page+1,1);else{if(R.book&&!R.book.finished){R.book.finished=true;saveProgress(true);dispatchEvent(new CustomEvent('pl-book',{detail:{id:R.book.id,title:R.book.title}}));toast('You finished this book. It’s marked as read.')}else toast('End of book')}}
function prev(){if(!R.pdf)return;if(S.mode==='text'&&R.screen>0){trackTime();R.screen--;placeCols(-1);updateUI();saveProgress();return}
  if(R.page>1)go(R.page-1,-1,true)}
function trackTime(){const now=Date.now(),dt=(now-R.t0)/1000;R.t0=now;if(!R.open)return;const per=S.mode==='text'?dt*R.screens:dt;
  if(dt>3&&dt<600&&per<900){SPD.avg=SPD.n?SPD.avg*.85+per*.15:per;SPD.n++;LS.set('speed',SPD)}}
let svT;
function saveProgress(now){const b=R.book;if(!b)return;b.page=R.page;b.frac=curFrac();b.opened=Date.now();
  clearTimeout(svT);const w=()=>DB.put('books',b);if(now)w();else svT=setTimeout(w,400)}

function chapterInfo(){const O=R.outline.filter(o=>o.pg).sort((a,b)=>a.pg-b.pg);let c=null,nx=null;for(const o of O){if(o.pg<=R.page)c=o;else{nx=o;break}}return{c,end:nx?nx.pg:R.pdf.numPages+1}}
function updateUI(){if(!R.pdf||!R.book)return;const N=R.pdf.numPages,pos=R.page-1+curFrac(),pct=Math.round(pos/N*100),pl=N-pos;
  const ch=chapterInfo(),cl=left(ch.end-1-pos),bl=left(pl);
  const opts=[`Page ${R.page} of ${N}`,`${pct}%`,cl?`${cl} left in chapter`:'Learning your reading speed…',bl?`${bl} left in book`:'Learning your reading speed…',''];
  $('#foot').textContent=opts[S.prog];$('#foot').hidden=S.prog===4;
  $('#pnum').textContent=S.mode==='text'&&R.screens>1?`${R.screen+1}/${R.screens}`:'';
  $('#pgLbl').textContent=`Page ${R.page} of ${N}`;$('#pct').textContent=`${pct}%${bl?' · '+bl+' left':''}`;
  $('#slider').value=R.page;$('#chap').textContent=ch.c?ch.c.t:'';if(window.PLStories)window.PLStories.onPage();
  const bm=isBm();$('#reader').classList.toggle('bm',bm);$('#bmBtn').setAttribute('aria-pressed',bm);$('#bmBtn').setAttribute('aria-label',bm?'Remove bookmark':'Bookmark this page');
  if($('#navSheet').classList.contains('on')&&!['search','stories'].includes($('#navSheet').dataset.tab))paintNav()}
function tick(){const d=new Date();$('#clock').textContent=d.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}
setInterval(()=>{tick();if(S.autoNight&&R.open)applyLook()},20000);tick();

/* bookmarks */
const isBm=()=>!!(R.book&&(R.book.bookmarks||[]).some(b=>b.page===R.page));
function toggleBm(){const b=R.book;if(!b)return;b.bookmarks=b.bookmarks||[];
  if(isBm()){b.bookmarks=b.bookmarks.filter(x=>x.page!==R.page);toast('Bookmark removed',1400)}
  else{const t=R.texts.get(R.page);b.bookmarks.push({page:R.page,at:Date.now(),snip:t&&t.plain?t.plain.slice(0,90):''});toast('Bookmarked page '+R.page,1400)}
  DB.put('books',b);updateUI()}

/* outline */
async function loadOutline(){R.outline=[];try{const o=await R.pdf.getOutline();if(!o)return;const out=[];
  const walk=async(items,d)=>{for(const it of items){let pg=null;try{let dest=it.dest;if(typeof dest==='string')dest=await R.pdf.getDestination(dest);if(Array.isArray(dest)&&dest[0]!=null){pg=typeof dest[0]==='object'?(await R.pdf.getPageIndex(dest[0]))+1:(Number.isInteger(dest[0])?dest[0]+1:null)}}catch(e){}
    out.push({t:it.title||'Untitled',d,pg});if(it.items&&it.items.length&&d<3)await walk(it.items,d+1)}};
  await walk(o,0);R.outline=out}catch(e){}}

/* sheets */
function openSheet(id,tab){closeSheets(true);const s=$('#'+id);if(tab)s.dataset.tab=tab;s.classList.add('on');$('#scrim').classList.add('on');
  if(id==='aaSheet')paintAa();if(id==='navSheet')paintNav()}
function closeSheets(keepScrim){for(const s of document.querySelectorAll('.sheetp'))s.classList.remove('on');if(!keepScrim)$('#scrim').classList.remove('on')}
const anySheet=()=>!!document.querySelector('.sheetp.on');
function paintNav(){const s=$('#navSheet'),t=s.dataset.tab||'toc',b=$('#navBody');
  $('#navTabs').innerHTML=[['toc','Contents'],['stories','Stories'],['bm','Bookmarks'],['search','Search']].map(([k,l])=>`<button role="tab" data-navtab="${k}" aria-selected="${k===t}">${l}</button>`).join('');
  if(t==='toc'){const ch=chapterInfo().c;b.innerHTML=R.outline.length?`<div class="toc">${R.outline.map(o=>`<a ${o.pg?`data-go="${o.pg}"`:''} class="${o===ch?'cur':''}" style="padding-left:${o.d*16}px"><span>${esc(o.t)}</span><span>${o.pg||''}</span></a>`).join('')}</div>`:`<p class="hint">This PDF has no table of contents. Use the slider, page number or search to move around.</p>`}
  else if(t==='stories'){b.replaceChildren();if(window.PLStories)window.PLStories.paintTab(b)}
  else if(t==='bm'){const L=[...(R.book.bookmarks||[])].sort((a,b)=>a.page-b.page);b.innerHTML=L.length?L.map(x=>`<div class="bml"><a data-go="${x.page}" class="res" style="display:flex;flex-direction:column;padding:12px 0;cursor:pointer"><b>Page ${x.page}</b>${x.snip?`<span class="sn" style="color:var(--mute);font-size:14px">${esc(x.snip)}…</span>`:''}</a><button data-delbm="${x.page}" aria-label="Delete bookmark on page ${x.page}">✕</button></div>`).join(''):`<p class="hint">No bookmarks yet. Tap the top-right corner of a page to add one.</p>`}
  else{b.innerHTML=`<form class="qin" id="sForm"><input id="sIn" type="search" placeholder="Search this book" aria-label="Search this book" value="${esc(R.lastQ||'')}"><button class="btn" style="height:44px">Find</button></form><div class="res" id="sRes"></div>`;setTimeout(()=>$('#sIn')&&$('#sIn').focus(),250);if(R.lastQ)runSearch(R.lastQ)}}
async function runSearch(q){q=q.trim();R.lastQ=q;const tok=++R.stok,out=$('#sRes');if(!out)return;if(q.length<2){out.innerHTML='<p class="hint">Type at least two letters.</p>';return}
  const N=R.pdf.numPages,ql=q.toLowerCase(),hits=[];
  const paint=(n,done)=>{if(tok!==R.stok||!$('#sRes'))return;$('#sRes').innerHTML=`<p class="hint">${done?`${hits.length}${hits.length>=150?'+':''} result${hits.length===1?'':'s'}`:`Searching page ${n} of ${N}…`}</p>`+hits.map(h=>`<a data-go="${h.n}"><span class="pn">Page ${h.n}</span><span class="sn">${h.s}</span></a>`).join('')};
  for(let n=1;n<=N;n++){if(tok!==R.stok)return;let t;try{t=await pageText(n)}catch(e){continue}
    const s=t.plain,low=s.toLowerCase();let i=low.indexOf(ql),k=0;
    while(i>=0&&k<3&&hits.length<150){const a=Math.max(0,i-50),z=Math.min(s.length,i+ql.length+60);hits.push({n,s:(a?'…':'')+esc(s.slice(a,i))+'<mark>'+esc(s.slice(i,i+ql.length))+'</mark>'+esc(s.slice(i+ql.length,z))+(z<s.length?'…':'')});i=low.indexOf(ql,i+ql.length);k++}
    if(n%15===0)paint(n,false);if(hits.length>=150)break}
  paint(N,true)}

/* book menu */
function openMenu(id){const b=books.find(x=>x.id===id);if(!b)return;
  $('#menuBody').innerHTML=`<div class="mh">${coverHTML(b)}<div><b>${esc(b.title)}</b><span>${esc(b.author?b.author+' · ':'')}${b.pages} pages · ${(b.size/1048576).toFixed(1)} MB</span></div></div>
  <button class="mi" data-open="${esc(b.id)}">Open book</button>
  ${window.PLPhotos?window.PLPhotos.menu(b):''}<button class="mi" data-sj="choose" data-id="${esc(b.id)}">Subject: ${esc(b.subject||'none')}</button>
  <button class="mi" data-mark="${esc(b.id)}">${b.finished?'Mark as unread':'Mark as read'}</button>
  <button class="mi red" data-del="${esc(b.id)}">Remove from this device</button>`;
  openSheet('menuSheet')}

/* import */
async function makeCover(pdf){try{const pg=await pdf.getPage(1),v0=pg.getViewport({scale:1}),v=pg.getViewport({scale:360/v0.width}),c=document.createElement('canvas');c.width=Math.floor(v.width);c.height=Math.floor(v.height);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);await pg.render({canvasContext:x,viewport:v}).promise;return c.toDataURL('image/jpeg',.82)}catch(e){return ''}}
async function addBuffer(name,size,buf,subject,free){const same=!free&&books.find(b=>b.name===name&&b.size===size);if(same){if(subject&&same.subject!==subject)await setSubject(same,subject);return 'dup'}
  const pdf=await loadDoc(new Uint8Array(buf.slice(0)));
  let title='',author='';try{const md=await pdf.getMetadata();title=String(md.info&&md.info.Title||'').trim();author=String(md.info&&md.info.Author||'').trim()}catch(e){}
  if(!title||title.length<2||/^(untitled|microsoft word|document\d*$)|\.(pdf|docx?|indd)$/i.test(title))title=name.replace(/\.pdf$/i,'').replace(/[_]+/g,' ').trim();
  const cover=await makeCover(pdf),pages=pdf.numPages;await pdf.destroy();
  const id='b'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
  const b={id,title,author,name,size,pages,added:Date.now(),opened:0,page:1,frac:0,finished:false,cover,bookmarks:[],subject:subject||''};if(free){b.title=free.title;b.author=free.author||author;b.free=free.key}
  const ok=await DB.put('files',{id,data:buf});await DB.put('books',b);books.push(b);return ok?'ok':'mem'}
async function importFiles(list,subject){const files=[...list].filter(f=>/pdf/i.test(f.type)||/\.pdf$/i.test(f.name));
  if(!files.length){toast('Choose PDF files');return}
  if(!lib){toast('The reader needs a connection the first time it loads.',4000);return}
  let add=0,dup=0,fail=0,mem=false;
  for(const [i,f] of files.entries()){toast(`Adding ${files.length>1?(i+1)+' of '+files.length+': ':''}${f.name}`,0);
    try{const r=await addBuffer(f.name,f.size,await f.arrayBuffer(),subject);if(r==='dup')dup++;else{add++;if(r==='mem')mem=true}}catch(e){console.error(e);fail++;toast(`Couldn't add ${f.name}: ${e&&e.name==='PasswordException'?'it is password-protected':e&&e.message==='timeout'?'it took too long to read':'it may be damaged'}`,4500);await new Promise(r=>setTimeout(r,1800))}}
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
  renderLibrary();if(fail&&!add&&!dup)return;toast(add?`Added ${add} book${add>1?'s':''}${dup?` · ${dup} already here`:''}${mem?' · this browser won\u2019t keep them after closing':''}`:(dup?'Already in your library':'Nothing added'),3200)}
/* A book from a free library goes on the shelf of its subject, which is made when missing. */
async function addFree(f,buf){if(!lib)throw new Error('no reader');const s=f.subject&&subjects.find(s=>s.name.toLowerCase()===f.subject.toLowerCase());
  await addBuffer(f.title+'.pdf',buf.byteLength,buf,s?s.name:f.subject,f);if(f.subject&&!s){subjects.push({name:f.subject,science:!!(IDEAS.find(i=>i[0]===f.subject)||[])[1]});saveSubjects()}
  renderLibrary();return books.find(b=>b.free===f.key)}
async function addSample(){if(!lib){toast('The reader needs a connection the first time it loads.',4000);return}
  try{const bin=atob(SAMPLE),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);const r=await addBuffer('Welcome to Paperlight.pdf',u.length,u.buffer);renderLibrary();if(r==='dup')toast('The guide book is already in your library');else{const b=books.find(x=>x.name==='Welcome to Paperlight.pdf');if(b)openBook(b.id)}}catch(e){console.error(e);toast('Could not add the guide book')}}

/* ---------- events ---------- */
let addTo='';const pickFiles=(subject='')=>{addTo=subject;$('#file').click()};
$('#addBtn').onclick=()=>chooseAdd();
function chooseAdd(){$('#menuBody').innerHTML=`<div class="cv-h">Add a book</div><button class="mi" data-act="pdf"><span>PDF from this phone</span></button><button class="mi" data-ph="open"><span>Photos of a paper book<small>For a book you own on paper, one chapter at a time</small></span></button>`;openSheet('menuSheet')}
$('#file').onchange=e=>{importFiles(e.target.files,addTo);e.target.value=''};
$('#q').addEventListener('input',()=>{V.free=false;if(V.view!=='lib')setView('lib');renderLib()});
$('#srchBtn').onclick=()=>{$('#top').classList.add('searching');$('#q').focus()};
$('#q').addEventListener('blur',()=>{if(!$('#q').value)$('#top').classList.remove('searching')});
addEventListener('dragover',e=>{e.preventDefault();document.body.classList.add('dragging')});
addEventListener('dragleave',e=>{if(!e.relatedTarget)document.body.classList.remove('dragging')});
addEventListener('drop',e=>{e.preventDefault();document.body.classList.remove('dragging');if(e.dataTransfer&&e.dataTransfer.files.length)importFiles(e.dataTransfer.files)});

document.addEventListener('click',async e=>{const t=e.target.closest('button,a,[data-open]');if(!t)return;const d=t.dataset;
  if(d.view){setView(d.view);return}
  if(d.act==='add'){chooseAdd();return}
  if(d.act==='pdf'){closeSheets();pickFiles();return}
  if(d.sj){const b=d.id&&books.find(x=>x.id===d.id);
    if(d.sj==='view'){V.free=d.on==='free';if(!V.free)V.shelves=!!d.on;saveV();renderLib()}
    else if(d.sj==='add')pickFiles(d.name);else if(d.sj==='new')editSubject();else if(d.sj==='newfor')editSubject(null,b);else if(d.sj==='edit')editSubject(d.name);else if(d.sj==='choose')chooseSubject(d.id);
    else if(d.sj==='idea'){$('#sjName').value=d.name;$('#sjSci').setAttribute('aria-checked',d.sci==='1')}
    else if(d.sj==='sci')t.setAttribute('aria-checked',t.getAttribute('aria-checked')!=='true');
    else if(d.sj==='set'&&b){await setSubject(b,d.name);closeSheets();renderLibrary()}
    else if(d.sj==='del'){const n=sjOld;closeSheets();if(await ask(`Remove the ${n} shelf? Its books stay in your library.`)){for(const x of books.filter(x=>x.subject===n))await setSubject(x,'');subjects=subjects.filter(x=>x.name!==n);saveSubjects();renderLibrary()}}
    return}
  if(d.act==='sample'){addSample();return}
  if(d.open){closeSheets();openBook(d.open);return}
  if(d.menu){openMenu(d.menu);return}
  if(d.filter){V.filter=d.filter;saveV();renderLib();return}
  if(d.list){V.list=d.list==='1';saveV();renderLib();return}
  if(d.mark){const b=books.find(x=>x.id===d.mark);if(b){b.finished=!b.finished;if(b.finished&&!b.opened)b.opened=Date.now();await DB.put('books',b)}closeSheets();renderLibrary();return}
  if(d.del){const b=books.find(x=>x.id===d.del);closeSheets();if(b&&await ask(`Remove "${b.title}" from this device? Its file and reading progress will be deleted.`)){await DB.del('files',b.id);await DB.del('books',b.id);if(window.PLStories)await window.PLStories.forget(b.id);if(window.PLAsk)await window.PLAsk.forget(b.id);books=books.filter(x=>x!==b);renderLibrary();toast('Removed')}return}
  if(d.k){const v=d.v,cur=S[d.k];S[d.k]=typeof DEF[d.k]==='number'?Number(v):v;if(String(cur)!==String(S[d.k]))settingChanged(d.k);return}
  if(d.t){S[d.t]=!S[d.t];settingChanged(d.t);return}
  if(d.step){const v=clamp(S.size+Number(d.step),1,SIZES.length);if(v!==S.size){S.size=v;settingChanged('size')}return}
  if(d.aatab){$('#aaSheet').dataset.tab=d.aatab;paintAa();return}
  if(d.navtab){$('#navSheet').dataset.tab=d.navtab;paintNav();return}
  if(d.go){closeSheets();$('#reader').classList.remove('ui');go(Number(d.go));return}
  if(d.delbm){R.book.bookmarks=(R.book.bookmarks||[]).filter(x=>x.page!==Number(d.delbm));DB.put('books',R.book);updateUI();paintNav();return}
  if(t.id==='instBtn'&&bip){bip.prompt();try{await bip.userChoice}catch(_){}bip=null;paintDev();return}
});
document.addEventListener('input',e=>{const r=e.target.dataset&&e.target.dataset.r;if(r){S[r]=Number(e.target.value);saveS();applyLook()}});
document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.r){saveS();repaintControls()}if(e.target.id==='sortSel'){V.sort=e.target.value;saveV();renderLib()}});
document.addEventListener('submit',e=>{if(e.target.id==='sForm'){e.preventDefault();runSearch($('#sIn').value)}else if(e.target.id==='sjForm'){e.preventDefault();saveSubject()}});
$('#scrim').onclick=()=>closeSheets();

/* reader controls */
$('#backBtn').onclick=closeReader;
$('#aaBtn').onclick=()=>openSheet('aaSheet');
$('#tocBtn').onclick=()=>openSheet('navSheet',R.outline.length?'toc':'bm');
$('#findBtn').onclick=()=>openSheet('navSheet','search');
$('#bmBtn').onclick=toggleBm;
$('#foot').onclick=e=>{e.stopPropagation();S.prog=(S.prog+1)%4;saveS();updateUI()};
$('#pgLbl').onclick=()=>{const f=$('#gotoF');f.hidden=!f.hidden;if(!f.hidden){$('#gotoI').max=R.pdf.numPages;$('#gotoI').value='';$('#gotoI').focus()}};
$('#gotoF').onsubmit=e=>{e.preventDefault();const n=parseInt($('#gotoI').value,10);if(n>=1){$('#gotoF').hidden=true;$('#gotoI').blur();go(n)}};
$('#slider').addEventListener('input',e=>{$('#pgLbl').textContent=`Page ${e.target.value} of ${R.pdf.numPages}`});
$('#slider').addEventListener('change',e=>go(Number(e.target.value)));

const rd=$('#reader');let px=null,py=0,pt=0;
rd.addEventListener('pointerdown',e=>{if(e.target.closest('.chrome,#foot,button'))return;px=e.clientX;py=e.clientY;pt=Date.now()});
rd.addEventListener('pointercancel',()=>{px=null});
rd.addEventListener('pointerup',e=>{if(px==null)return;const dx=e.clientX-px,dy=e.clientY-py,dt=Date.now()-pt;px=null;
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.3&&dt<900){if(rd.classList.contains('ui'))rd.classList.remove('ui');dx<0?next():prev();return}
  if(Math.abs(dx)<12&&Math.abs(dy)<12&&dt<600)tap(e.clientX,e.clientY)});
function tap(x,y){if(e2())return;const W=innerWidth,H=innerHeight;
  if(rd.classList.contains('ui')){rd.classList.remove('ui');$('#gotoF').hidden=true;return}
  if(x>W-70&&y<90){toggleBm();return}
  if(y<H*.12){rd.classList.add('ui');return}
  if(x<W*.28)prev();else if(x>W*.72)next();else rd.classList.add('ui')}
const e2=()=>anySheet();
addEventListener('keydown',e=>{if(!R.open||(window.PLStories&&window.PLStories.playing()))return;if(e.target.matches('input,select,textarea'))return;
  if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();next()}
  else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();prev()}
  else if(e.key==='Escape'){if(anySheet())closeSheets();else if(rd.classList.contains('ui'))rd.classList.remove('ui');else closeReader()}});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(R.open){const f=curFrac();R.cache.clear();R.frac=f;render(0)}},180)});

/* ---------- what ai.js, stories.js and ask.js may use ---------- */
window.PL={$,esc,clamp,toast,ask,nat,NAT,DB,R,LS,go,wake,pageText,openSheet,closeSheets,paintNav,isScience,setView,closeReader,openBook,addFree,renderLibrary,books:()=>books,setMode(m){if(S.mode!==m){S.mode=m;saveS()}},showFree(){V.free=true;$('#q').value='';setView('lib');renderLib()},closeChrome:()=>rd.classList.remove('ui')};

/* ---------- start ---------- */
const ready=window.PL.ready=(async()=>{await DB.open();books=await DB.all();})();
window.plBack=()=>{if(!$('#dlg').hidden){$('#dlgN').click();return true}if(anySheet()){closeSheets();return true}
  if(window.PLStories&&window.PLStories.back())return true;
  if(R.open){if(rd.classList.contains('ui')){rd.classList.remove('ui');return true}closeReader();return true}
  if($('#top').classList.contains('searching')){$('#q').value='';$('#top').classList.remove('searching');renderLib();return true}
  if(V.view!=='home'){setView('home');return true}return false};
window.plIncoming=async(url,name)=>{await ready;if(!lib)return;name=name||'Book.pdf';toast('Adding '+name,0);
  try{const res=await fetch(url);if(!res.ok)throw new Error('read');const buf=await res.arrayBuffer();
    const r=await addBuffer(name,buf.byteLength,buf);renderLibrary();
    const b=books.find(x=>x.name===name&&x.size===buf.byteLength);toast(r==='dup'?'Already in your library':'Added to your library',1600);
    if(b){if(R.open)closeReader();openBook(b.id)}}catch(e){console.error(e);toast('That file could not be added.',3500)}};
(async()=>{await ready;if(document.readyState==='loading')await new Promise(r=>addEventListener('DOMContentLoaded',r,{once:true}));for(const e of document.querySelectorAll('.hd-glim'))e.innerHTML=window.Glim.svg('happy');applyLook();setView(V.view||'home');renderLibrary();
  if(location.hash==='#reading')history.replaceState(null,'',location.pathname+location.search);
  if(!lib)toast('Couldn’t load the reader engine. Check your connection.',5000)})();
try{if(!NAT&&'serviceWorker' in navigator&&window.self===window.top)navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
}
