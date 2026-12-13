const S={H:'Households',U:'Users',M:'Memberships',C:'Categories',I:'Items',A:'AuditLog',SS:'Sessions'}, MAX=5*1024*1024;
function doGet(){return out({ok:true,app:'HomeKeep API',version:'2.0'});}
function doPost(e){try{let r=JSON.parse(e.postData.contents||'{}');return out(Object.assign({ok:true},route(r)||{}));}catch(x){return out({ok:false,error:String(x.message||x)});}}
function out(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);}
function route(r){switch(r.action){
case 'register':return reg(r);case 'login':return login(r);case 'logout':return logoutSession(r.token);
case 'myHouseholds':{let u=auth(r.token);return {households:homes(u),user:u};}
case 'createHousehold':return createHome(auth(r.token),r);
case 'joinHousehold':return joinHome(auth(r.token),r);
case 'getData':return getData(auth(r.token),r);
case 'addCategory':return addCat(auth(r.token),r);
case 'saveItem':return saveItem(auth(r.token),r);
case 'deleteItem':return deleteItem(auth(r.token),r);
case 'rotateInvite':return rotateInvite(auth(r.token),r);
default:throw Error('Unknown API action');}}
function setupHomeKeep(){
 const ss=db();
 mk(ss,S.H,['HouseholdID','HouseholdName','InviteCodeHash','Active','CreatedBy','CreatedAt']);
 mk(ss,S.U,['UserID','Name','Email','Salt','PasswordHash','Active','CreatedAt']);
 mk(ss,S.M,['MembershipID','HouseholdID','UserID','Role','Active','JoinedAt']);
 mk(ss,S.C,['CategoryID','HouseholdID','CategoryName','Active','CreatedBy','CreatedAt']);
 mk(ss,S.I,['ItemID','HouseholdID','CreatedByUserID','Subject','ItemType','Category','PurchaseHireDate','ExpiryMode','ExpiryDate','DurationValue','DurationUnit','Remarks','FileName','FileURL','CreatedAt','UpdatedAt']);
 mk(ss,S.A,['Timestamp','UserID','HouseholdID','Action','ItemID','Details']);
 mk(ss,S.SS,['SessionHash','UserID','Active','CreatedAt','LastSeen']);
 let c=sh(S.C);if(c.getLastRow()===1)['Electronics','Home Appliances','Vehicle','Insurance','Warranty','Subscription','Rental / Hire','Maintenance','Personal','Other'].forEach(n=>c.appendRow([Utilities.getUuid(),' ',n,true,'system',new Date()]));
 return 'Setup complete';
}
function reg(r){let name=clean(r.name,80),email=mail(r.email),pw=String(r.pin||'');if(!name||pw.length<8)throw Error('Name and password/PIN (minimum 8 characters) required');let u=sh(S.U),a=u.getDataRange().getValues();if(a.slice(1).some(x=>String(x[2]).toLowerCase()===email))throw Error('Email already registered');let salt=Utilities.getUuid(),id=Utilities.getUuid();u.appendRow([id,name,email,salt,hash(pw,salt),true,new Date()]);let user={userId:id,name,email};return {token:session(user),user,households:[]};}
function login(r){let email=mail(r.email),pw=String(r.pin||''),a=sh(S.U).getDataRange().getValues();for(let i=1;i<a.length;i++){let x=a[i];if(String(x[2]).toLowerCase()===email&&yes(x[5])&&hash(pw,String(x[3]))===String(x[4])){let user={userId:x[0],name:x[1],email};return {token:session(user),user,households:homes(user)};}}throw Error('Incorrect login or inactive account');}
function createHome(u,r){let name=clean(r.name,80);if(!name)throw Error('Household name required');let id=Utilities.getUuid(),code=invite();sh(S.H).appendRow([id,name,hash(code,'HOMEKEEP_INVITE'),true,u.userId,new Date()]);sh(S.M).appendRow([Utilities.getUuid(),id,u.userId,'ADMIN',true,new Date()]);audit(u,id,'CREATE_HOUSEHOLD','',name);return {households:homes(u),householdId:id,inviteCode:code};}
function joinHome(u,r){let code=String(r.inviteCode||'').trim().toUpperCase(),a=sh(S.H).getDataRange().getValues(),hid='';for(let i=1;i<a.length;i++)if(yes(a[i][3])&&hash(code,'HOMEKEEP_INVITE')===String(a[i][2]))hid=a[i][0];if(!hid)throw Error('Invalid invitation code');let m=sh(S.M),v=m.getDataRange().getValues();if(v.slice(1).some(x=>String(x[1])===String(hid)&&String(x[2])===String(u.userId)&&yes(x[4])))throw Error('Already a household member');m.appendRow([Utilities.getUuid(),hid,u.userId,'MEMBER',true,new Date()]);return {households:homes(u)};}
function homes(u){let m=sh(S.M).getDataRange().getValues(),h=sh(S.H).getDataRange().getValues(),map={};h.slice(1).forEach(x=>map[x[0]]=x);let o=[];m.slice(1).forEach(x=>{let z=map[x[1]];if(String(x[2])===String(u.userId)&&yes(x[4])&&z&&yes(z[3]))o.push({householdId:z[0],name:z[1],role:x[3]});});return o;}
function member(uid,hid){let m=sh(S.M).getDataRange().getValues(),h=sh(S.H).getDataRange().getValues();for(let i=1;i<m.length;i++)if(String(m[i][1])===String(hid)&&String(m[i][2])===String(uid)&&yes(m[i][4]))for(let j=1;j<h.length;j++)if(String(h[j][0])===String(hid)&&yes(h[j][3]))return {householdId:hid,name:h[j][1],role:m[i][3]};throw Error('Not an active member of this household');}
function getData(u,r){let h=member(u.userId,r.householdId);return {activeHousehold:h,categories:cats(h.householdId),items:items(h.householdId),user:u};}
function cats(hid){return sh(S.C).getDataRange().getValues().slice(1).filter(x=>(!x[1]||String(x[1]).trim()===''||String(x[1])===String(hid))&&yes(x[3])).map(x=>String(x[2])).sort();}
function addCat(u,r){let h=member(u.userId,r.householdId),n=clean(r.name,60);if(!n)throw Error('Category name required');let s=sh(S.C),a=s.getDataRange().getValues();if(!a.slice(1).some(x=>String(x[1])===String(h.householdId)&&String(x[2]).toLowerCase()===n.toLowerCase()&&yes(x[3])))s.appendRow([Utilities.getUuid(),h.householdId,n,true,u.userId,new Date()]);return {categories:cats(h.householdId)};}
function saveItem(u,r){let h=member(u.userId,r.householdId),subject=clean(r.subject,150),start=date(r.purchaseDate);if(!subject||!start)throw Error('Subject and purchase/hire date are required');let exp;if(r.expiryMode==='duration'){let n=Number(r.durationValue);if(n<1||n>1200)throw Error('Duration must be 1–1200');exp=new Date(start);if(r.durationUnit==='months')exp.setMonth(exp.getMonth()+n);else exp.setDate(exp.getDate()+n);}else{exp=date(r.expiryDate);if(!exp)throw Error('Expiry date required');}
let s=sh(S.I),a=s.getDataRange().getValues(),id=String(r.itemId||''),row=-1,old=null;for(let i=1;i<a.length;i++)if(String(a[i][0])===id&&String(a[i][1])===String(h.householdId)){row=i+1;old=a[i];}
if(id&&row<0)throw Error('Item not found');let f=old?{name:old[12],url:old[13]}:null;if(r.fileData)f=upload(u,r.fileData,r.fileName);
let rec=[id||Utilities.getUuid(),h.householdId,u.userId,subject,r.itemType||'Product',r.category||'Other',start,r.expiryMode||'date',exp,r.expiryMode==='duration'?Number(r.durationValue):'',r.expiryMode==='duration'?r.durationUnit:'',String(r.remarks||''),f?f.name:'',f?f.url:'',old?old[14]:new Date(),new Date()];
if(row>0)s.getRange(row,1,1,rec.length).setValues([rec]);else s.appendRow(rec);audit(u,h.householdId,id?'UPDATE':'CREATE',rec[0],subject);return {items:items(h.householdId)};}
function items(hid){return sh(S.I).getDataRange().getValues().slice(1).filter(x=>String(x[1])===String(hid)).map(x=>({itemId:x[0],subject:x[3],itemType:x[4],category:x[5],purchaseDate:iso(x[6]),expiryMode:x[7],expiryDate:iso(x[8]),durationValue:x[9],durationUnit:x[10],remarks:x[11],fileName:x[12],fileUrl:x[13],createdAt:iso(x[14]),updatedAt:iso(x[15])}));}
function deleteItem(u,r){let h=member(u.userId,r.householdId),s=sh(S.I),a=s.getDataRange().getValues();for(let i=1;i<a.length;i++)if(String(a[i][0])===String(r.itemId)&&String(a[i][1])===String(h.householdId)){s.deleteRow(i+1);audit(u,h.householdId,'DELETE',r.itemId,a[i][3]);return {items:items(h.householdId)};}throw Error('Item not found');}
function rotateInvite(u,r){let h=member(u.userId,r.householdId);if(h.role!=='ADMIN')throw Error('Only household admin can rotate invite code');let code=invite(),s=sh(S.H),a=s.getDataRange().getValues();for(let i=1;i<a.length;i++)if(String(a[i][0])===String(h.householdId))s.getRange(i+1,3).setValue(hash(code,'HOMEKEEP_INVITE'));return {inviteCode:code};}
function upload(u,data,name){let folder=PropertiesService.getScriptProperties().getProperty('UPLOAD_FOLDER_ID');if(!folder)throw Error('UPLOAD_FOLDER_ID not set');let bytes=Utilities.base64Decode(String(data).split(',').pop());if(bytes.length>MAX)throw Error('File limit is 5 MB');let fn=String(name||'attachment').replace(/[^\w.\- ()]/g,'_').slice(0,120),f=DriveApp.getFolderById(folder).createFile(Utilities.newBlob(bytes,'application/octet-stream',fn));try{f.addViewer(u.email);}catch(e){f.setTrashed(true);throw Error('Cannot grant Drive access to this email; check sharing settings');}return {name:f.getName(),url:f.getUrl()};}
// Persistent login: sessions live in the Sessions sheet until the user explicitly logs out.
// The raw bearer token is never stored in Sheets; only its SHA-256 hash is stored.
function auth(t){
 if(!t)throw Error('Please sign in');
 let key=hash(String(t),'HOMEKEEP_SESSION'),s=sh(S.SS),a=s.getDataRange().getValues();
 for(let i=1;i<a.length;i++)if(String(a[i][0])===key&&yes(a[i][2])){
  let urows=sh(S.U).getDataRange().getValues();
  for(let j=1;j<urows.length;j++)if(String(urows[j][0])===String(a[i][1])&&yes(urows[j][5])){
   s.getRange(i+1,5).setValue(new Date());return {userId:urows[j][0],name:urows[j][1],email:urows[j][2]};
  }
  throw Error('Account inactive');
 }
 throw Error('Session not found. Please sign in again.');
}
function session(u){
 let t=Utilities.getUuid()+Utilities.getUuid();
 sh(S.SS).appendRow([hash(t,'HOMEKEEP_SESSION'),u.userId,true,new Date(),new Date()]);
 return t;
}
function logoutSession(t){if(!t)return {};let key=hash(String(t),'HOMEKEEP_SESSION'),s=sh(S.SS),a=s.getDataRange().getValues();for(let i=1;i<a.length;i++)if(String(a[i][0])===key){s.getRange(i+1,3).setValue(false);s.getRange(i+1,5).setValue(new Date());break;}return {};}

function audit(u,h,a,id,d){sh(S.A).appendRow([new Date(),u,h,a,id,d]);}
function hash(v,s){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,String(s)+':'+String(v),Utilities.Charset.UTF_8).map(b=>('0'+((b+256)%256).toString(16)).slice(-2)).join('');}
function invite(){return Utilities.getUuid().replace(/-/g,'').slice(0,20).toUpperCase();}
function mail(v){let x=String(v||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))throw Error('Enter a valid email');return x;}
function clean(v,n){return String(v||'').trim().replace(/\s+/g,' ').slice(0,n);}
function yes(v){return v===true||String(v).toUpperCase()==='TRUE';}
function date(v){if(!v)return null;let p=String(v).split('-').map(Number);if(p.length!==3)return null;let d=new Date(p[0],p[1]-1,p[2]);return isNaN(d)?null:d;}
function iso(v){if(!v)return '';let d=v instanceof Date?v:new Date(v);return isNaN(d)?'':Utilities.formatDate(d,Session.getScriptTimeZone(),'yyyy-MM-dd');}
function db(){let id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');if(!id)throw Error('Set SPREADSHEET_ID in Script Properties');return SpreadsheetApp.openById(id);}
function sh(n){let x=db().getSheetByName(n);if(!x)throw Error('Missing '+n+' sheet; run setupHomeKeep()');return x;}
function mk(ss,n,head){let x=ss.getSheetByName(n)||ss.insertSheet(n);if(!x.getLastRow())x.appendRow(head);x.setFrozenRows(1);x.getRange(1,1,1,head.length).setFontWeight('bold');}
