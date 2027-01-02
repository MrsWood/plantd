// Private photos. No publicly shared files, no garden JSON changes, and
// no client-controlled Drive folder IDs. One folder per saved planting ID.
const PHOTO_FOLDER_PROPERTY='PLANTD_PHOTO_FOLDER_ID';
const PHOTO_LIMIT=30, PHOTO_MAX_BYTES=800000, PHOTO_UPLOAD_MAX_BYTES=300000; // Legacy photos remain readable.
function authorizePlantdPhotos(){
  assertOwner_();
  // Run once from the bound editor to grant the new Drive scope.
  DriveApp.getRootFolder().getId();
}
function savedPhotoPlant_(plantId){
  if(typeof plantId!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(plantId))throw Error('Invalid plant reference.');
  const plant=readState_(spreadsheet_().getSheetByName(LAYOUT_SHEET)).data?.plants.find(p=>p.id===plantId);
  if(!plant)throw Error('Save the planting first.');
  return plant;
}
function photoFolder_(plantId,create){
  const props=PropertiesService.getScriptProperties();let rootId=props.getProperty(PHOTO_FOLDER_PROPERTY),root;
  if(!rootId){
    if(!create)return null;
    root=DriveApp.createFolder('Plantd Photos');props.setProperty(PHOTO_FOLDER_PROPERTY,root.getId());
  }else root=DriveApp.getFolderById(rootId);
  const children=root.getFoldersByName('plant-'+plantId);
  if(children.hasNext())return children.next();
  return create?root.createFolder('plant-'+plantId):null;
}
function photoFiles_(folder){
  if(!folder)return [];
  const files=folder.getFiles(),out=[];
  while(files.hasNext()){
    const file=files.next();
    if(!file.isTrashed()&&/^plantd-[a-zA-Z0-9-]+\.jpg$/.test(file.getName())&&file.getMimeType()==='image/jpeg'&&file.getSize()<=PHOTO_MAX_BYTES)out.push(file);
    if(out.length>PHOTO_LIMIT)throw Error('Photo folder limit exceeded.');
  }return out;
}
function photoMetadata_(file){
  return {id:file.getId(),created:file.getDateCreated().toISOString(),bytes:file.getSize()};
}
function listPlantPhotosJson(plantId){
  assertOwner_();
  return withLock_(()=>{savedPhotoPlant_(plantId);return JSON.stringify({ok:true,photos:photoFiles_(photoFolder_(plantId,false)).map(photoMetadata_).sort((a,b)=>b.created.localeCompare(a.created))});});
}
function uploadPlantPhotoJson(plantId,base64){
  assertOwner_();
  if(typeof base64!=='string'||base64.length>Math.ceil(PHOTO_UPLOAD_MAX_BYTES/3)*4||!base64||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw Error('Invalid photo size or format.');
  const bytes=Utilities.base64Decode(base64);
  if(bytes.length<4||bytes.length>PHOTO_UPLOAD_MAX_BYTES||(bytes[0]&255)!==255||(bytes[1]&255)!==216||(bytes[bytes.length-2]&255)!==255||(bytes[bytes.length-1]&255)!==217)throw Error('Only compressed JPEG photos are supported.');
  return withLock_(()=>{
    savedPhotoPlant_(plantId);const folder=photoFolder_(plantId,true);
    if(photoFiles_(folder).length>=PHOTO_LIMIT)throw Error('Maximum 30 photos per planting.');
    const name='plantd-'+Utilities.getUuid()+'.jpg',file=folder.createFile(Utilities.newBlob(bytes,'image/jpeg',name));
    return JSON.stringify({ok:true,photo:photoMetadata_(file)});
  });
}
function findPhoto_(plantId,photoId){
  savedPhotoPlant_(plantId);
  if(typeof photoId!=='string'||!/^[a-zA-Z0-9_-]{1,150}$/.test(photoId))throw Error('Invalid photo reference.');
  const file=photoFiles_(photoFolder_(plantId,false)).find(f=>f.getId()===photoId);
  if(!file)throw Error('Photo not found in this planting.');
  return file;
}
function readPlantPhotoJson(plantId,photoId){
  assertOwner_();
  return withLock_(()=>{const file=findPhoto_(plantId,photoId);return JSON.stringify({ok:true,base64:Utilities.base64Encode(file.getBlob().getBytes())});});
}
function deletePlantPhotoJson(plantId,photoId){
  assertOwner_();
  return withLock_(()=>{findPhoto_(plantId,photoId).setTrashed(true);return JSON.stringify({ok:true});});
}
