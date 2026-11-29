// Dependency-free OOXML workbook, using stored ZIP entries. Strings are inline strings,
// never formulas. All report records and totals retain the source register values.
type Cell=string|number|null;
const xml=(v:unknown)=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/[&<>"']/g,ch=>(({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;' } as Record<string,string>)[ch]??ch));
const table=Array.from({length:256},(_,n)=>{let c=n;for(let j=0;j<8;j++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(bytes:Buffer){let c=0xffffffff;for(const b of bytes)c=(table[(c^b)&255]??0)^(c>>>8);return (c^0xffffffff)>>>0;}
function zip(entries:Record<string,string>):Buffer{
 const local:Buffer[]=[],central:Buffer[]=[];let offset=0,centralSize=0;
 for(const [name,text] of Object.entries(entries)){
  const file=Buffer.from(name),data=Buffer.from(text),crc=crc32(data);
  const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(33,12);l.writeUInt32LE(crc,14);l.writeUInt32LE(data.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(file.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(33,14);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(file.length,28);c.writeUInt32LE(offset,42);
  local.push(l,file,data);central.push(c,file);offset+=l.length+file.length+data.length;centralSize+=c.length+file.length;
 }
 const end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(central.length/2,8);end.writeUInt16LE(central.length/2,10);end.writeUInt32LE(centralSize,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,...central,end]);
}
function col(n:number){let s='';for(let k=n+1;k>0;k=Math.floor((k-1)/26))s=String.fromCharCode(65+(k-1)%26)+s;return s;}
export function buildReportXlsx(columns:string[],rows:Cell[][],totals:(number|null)[],title:string,period:string):Buffer{
 const data:Cell[][]=[[title],[period],columns,...rows,['Total',...totals.slice(1)]];
 const sheet=data.map((row,n)=>'<row r="'+(n+1)+'">'+row.map((v,i)=>{
  if(v===null)return '';
  const cell=col(i)+(n+1);
  if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+cell+'"><v>'+v+'</v></c>';
  return '<c r="'+cell+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 }).join('')+'</row>').join('');
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 return zip({
  '[Content_Types].xml':decl+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  '_rels/.rels':decl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml':decl+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Register" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':decl+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml':decl+'<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="'+columns.length+'" width="23" customWidth="1"/></cols><sheetData>'+sheet+'</sheetData></worksheet>'
 });
}
