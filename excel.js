// Excel parser: preserve exact headers, raw cached formula values and formatted student IDs.
export function parseWorkbook(XLSX,buffer){
 const wb=XLSX.read(buffer,{type:"array",cellFormula:true,cellText:true});
 const sh=wb.Sheets[wb.SheetNames.includes("Course")?"Course":wb.SheetNames[0]];
 if(!sh||!sh["!ref"])throw Error("Empty worksheet");
 const range=XLSX.utils.decode_range(sh["!ref"]);
 const cell=(r,c)=>sh[XLSX.utils.encode_cell({r,c})];
 const val=(r,c)=>cell(r,c)?.v;
 const txt=(r,c)=>String(cell(r,c)?.w??val(r,c)??"");
 const display=(r,c)=>{const v=val(r,c);return v==null||v===""?null:txt(r,c)};
 const metadata=Array.from({length:Math.min(range.e.r+1,30)},(_,r)=>Array.from({length:Math.min(range.e.c+1,30)},(_,c)=>txt(r,c)).filter(Boolean).join(" "));
 const course=metadata.map(x=>x.match(/^\s*Course\s*:\s*([A-Za-z]+\s*\d+)\s*[-–:]?\s*(.*)$/i)).find(Boolean);
 const section=metadata.map(x=>x.match(/^\s*Section\s*:\s*([^,]+?)(?:\s*,|$)/i)).find(Boolean);
 const trimester=metadata.map(x=>x.match(/^\s*Trimester\s*:\s*(.+)$/i)).find(Boolean);
 if(!course||!section||!trimester)throw Error("Course, section or trimester missing in workbook heading.");
 let header=-1,idCol=-1,nameCol=-1;
 for(let r=0;r<Math.min(30,range.e.r+1);r++){for(let c=0;c<=range.e.c;c++){const s=txt(r,c).trim().toLowerCase();if(s==="student id")idCol=c;if(s==="student name")nameCol=c}if(idCol>=0&&nameCol>=0){header=r;break}idCol=-1;nameCol=-1}
 if(header<0)throw Error("Student ID and Student Name headers not found.");
 const weightRow=header+1,hasWeight=Array.from({length:range.e.c+1},(_,c)=>txt(weightRow,c)).some(x=>/weight/i.test(x));
 const start=header+(hasWeight?2:1),students=[],seen=new Set(),rowNumbers=[];
 for(let r=start;r<=range.e.r;r++){const id=txt(r,idCol).trim(),name=txt(r,nameCol);if(!id&&!name)continue;if(!id||!name||!/^\d+$/.test(id))throw Error("Invalid student ID or name at row "+(r+1));if(seen.has(id))throw Error("Duplicate ID at row "+(r+1));seen.add(id);rowNumbers.push(r);students.push({student_no:id,name,marks:{}})}
 if(!students.length)throw Error("No student records found.");
 const assessments=[];
 for(let c=0;c<=range.e.c;c++){const label=txt(header,c);if(c===idCol||c===nameCol||["SL","F","W/I"].includes(label.trim()))continue;const populated=rowNumbers.some(r=>{const v=val(r,c);return (v!==null&&v!==undefined&&v!=="")||!!cell(r,c)?.f});const weight=hasWeight?display(weightRow,c):null;if(!label&&!populated&&(weight==null||weight===""))continue;const key=XLSX.utils.encode_col(c);assessments.push({key,label,weight:weight===""||weight==null?null:weight});for(let i=0;i<students.length;i++){const v=val(rowNumbers[i],c),entry=cell(rowNumbers[i],c);if(entry?.t==="e")throw Error("Excel error in "+key+(rowNumbers[i]+1));if(entry?.f&&(v==null||v===""))throw Error("Formula has no cached result in "+key+(rowNumbers[i]+1)+". Recalculate and save the file first.");students[i].marks[key]=display(rowNumbers[i],c)}}
 return {code:course[1].trim().replace(/\s+/g," ").replace(/([A-Za-z])(?=\d)/,"$1 ").toUpperCase(),title:course[2].trim(),section:section[1].trim().toUpperCase(),trimester:trimester[1].trim(),assessments,students};
}