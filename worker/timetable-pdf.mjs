import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';

export async function timetablePDF({title,subtitle,week,rows}){
  const pdf=await PDFDocument.create();pdf.setTitle(title);pdf.setAuthor('CampusConnect · FPK');
  const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  const printable=value=>[...String(value??'').replace(/\s+/g,' ')].map(char=>{try{regular.encodeText(char);return char}catch{return '?'}}).join('');
  const wrap=(value,width)=>{
    const lines=[];let line='';
    for(const char of printable(value)){
      if(regular.widthOfTextAtSize(line+char,9)>width&&line){lines.push(line.trim());line=''}line+=char;
    }
    if(line)lines.push(line.trim());return lines.length?lines:[''];
  };
  const widths=[72,82,220,150,140,114],labels=['Jour','Horaire','Module','Enseignant','Salle','Filière'];
  const days=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];let page,y;
  function newPage(){
    page=pdf.addPage([842,595]);y=552;
    page.drawText(printable(title),{x:32,y,size:17,font:bold,color:rgb(.13,.19,.21)});y-=23;
    page.drawText(printable(subtitle),{x:32,y,size:10,font:regular});y-=18;
    page.drawText(printable('Semaine du '+week+' · CampusConnect FPK'),{x:32,y,size:9,font:regular});y-=30;
    let x=32;labels.forEach((label,index)=>{page.drawText(label,{x:x+5,y,size:10,font:bold});x+=widths[index]});y-=10;
    page.drawLine({start:{x:32,y},end:{x:810,y},thickness:1,color:rgb(.7,.7,.7)});y-=16;
  }
  newPage();
  for(const row of rows){
    const values=[days[row.day]+(row.sessionDate?' '+row.sessionDate:''),row.start+' - '+row.end,row.title+(row.changedAt?' (modifié)':''),row.teacher,row.room,row.program||''];
    const cells=values.map((value,index)=>wrap(value,widths[index]-10)),height=Math.max(...cells.map(cell=>cell.length))*12+12;
    if(y-height<42)newPage();
    let x=32;cells.forEach((cell,index)=>{cell.forEach((line,n)=>page.drawText(line,{x:x+5,y:y-n*12,size:9,font:regular}));x+=widths[index]});y-=height;
    page.drawLine({start:{x:32,y:y+8},end:{x:810,y:y+8},thickness:.3,color:rgb(.85,.85,.85)});
  }
  if(!rows.length)page.drawText('Aucune séance publiée pour cette semaine.',{x:32,y,size:11,font:regular});
  const pages=pdf.getPages();pages.forEach((item,index)=>item.drawText('CampusConnect · '+(index+1)+' / '+pages.length,{x:32,y:22,size:8,font:regular}));
  return pdf.save();
}
