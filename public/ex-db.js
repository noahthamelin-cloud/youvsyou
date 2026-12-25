/* ============================================================
   You vs You v4 - exercise database
   Every lift has a permanent id. Names can change, ids never do.

   load - what the typed weight means:
     bar      total barbell weight, bar included
     db       weight of ONE dumbbell           (dbs = how many are held)
     dbpair   both dumbbells added together
     stack    number on the machine or cable stack
     side     plates on one side
     plates   all plates, both sides (sled or lever weight not included)
     bw       bodyweight, no load field needed
     bwplus   bodyweight plus added weight (0 = bodyweight only)
     assist   assistance weight, so lower is harder
     reps     reps only
     time     seconds
   uni  - each side trained separately, reps typed are per side
   cat  - heavy | comp | iso | core   (drives rest, RIR and warm-ups)
   p / s - primary and secondary muscles, e = regional emphasis
   These muscle shares are practical estimates, not measurements.
   ============================================================ */
(function(){
const DB = {}, NAMES = {};
function X(id, name, load, cat, p, s, o){
  DB[id] = Object.assign({ id, name, load, cat, p:p?p.split(' '):[], s:s?s.split(' '):[], dbs: load==='db' ? 2 : 1, uni:false }, o||{});
  (DB[id].names || []).concat([name]).forEach(n => { NAMES[n] = id; });
}
/* ---- barbell ---- */
X('BB_FLAT_BENCH','Barbell Bench Press','bar','heavy','chest','fdelt triceps',{names:['Barbell bench press']});
X('BB_INCLINE_BENCH','Barbell Incline Bench Press','bar','comp','chest','fdelt triceps',{e:'uchest'});
X('BENCH_UNSPEC','Bench Press (old program)','bar','heavy','chest','fdelt triceps',{names:['Bench Press'],ask:'BB_FLAT_BENCH'});
X('BB_BACK_SQUAT','Barbell Back Squat','bar','heavy','quads','glutes adductors erectors',{names:['Back Squat']});
X('SQUAT_UNSPEC','Squat (old program)','bar','heavy','quads','glutes adductors erectors',{names:['Squat'],ask:'BB_BACK_SQUAT'});
X('BB_RDL','Romanian Deadlift','bar','heavy','hams','glutes erectors',{names:['RDL']});
X('BB_HIP_THRUST','Barbell Hip Thrust','bar','comp','glutes','hams');
X('TRAP_BAR_DL','Trap Bar Deadlift','bar','heavy','glutes hams','quads erectors uback');
X('EZ_CURL','EZ-Bar Curl','bar','iso','biceps','brach');
/* ---- dumbbell ---- */
X('DB_INCLINE_PRESS','Incline DB Chest Press','db','comp','chest','fdelt triceps',{e:'uchest',names:['Incline DB chest press','DB Incline Chest Press','Incline Db Press']});
X('DB_INCLINE_NG','Neutral-Grip Incline DB Press','db','comp','chest','fdelt triceps',{e:'uchest',names:['NG Incline DB Chest Press']});
X('DB_HIGH_INCLINE','High Incline DB Press','db','comp','chest fdelt','triceps',{e:'uchest'});
X('HIGH_INCLINE_UNSPEC','High Incline Press (old program)','db','comp','chest fdelt','triceps',{e:'uchest',names:['High incline Press'],ask:'DB_HIGH_INCLINE'});
X('DB_FLAT_PRESS','Flat DB Chest Press','db','comp','chest','fdelt triceps',{names:['Flat Db Chest Press']});
X('DB_HEX_PRESS','DB Hex Press','db','iso','chest','triceps');
X('DB_SHOULDER_PRESS','Seated DB Shoulder Press','db','comp','fdelt','sdelt triceps',{names:['DB Shoulder Press']});
X('DB_LATERAL','DB Lateral Raise','db','iso','sdelt','');
X('DB_LATERAL_CS','Chest-Supported Lateral Raise','db','iso','sdelt','',{names:['Lateral Raises (chest Supported)','Chest Suppored Lat Raises']});
X('DB_CS_ROW','Chest-Supported DB Row','db','comp','uback lats','rdelt biceps',{names:['Chest Supported DB row']});
X('DB_3PT_ROW','3-Point DB Row','db','comp','lats','uback biceps',{dbs:1,uni:true,names:['3-point DB Row']});
X('DB_ROW','DB Row','db','comp','lats','uback biceps',{dbs:1,uni:true});
X('DB_REAR_FLY_CS','Chest-Supported DB Rear Delt Fly','db','iso','rdelt','uback',{names:['Chest Supported DB rear delt fly']});
X('REAR_FLY_UNSPEC','Rear Delt Fly (old program)','db','iso','rdelt','uback',{names:['Rear Delt Flies']});
X('DB_INCLINE_CURL','Incline DB Curl','db','iso','biceps','brach',{names:['Incline DB curls','Incline Curl']});
X('DB_HAMMER_CURL','Hammer Curl','db','iso','brach','biceps',{names:['Hammer Curls','Standing DB Hammer Curl']});
X('DB_INCLINE_TRI','Incline DB Triceps Extension','db','iso','triceps','',{names:['Incline DB tricep Extensions']});
X('DB_PULLOVER','DB Pullover','db','iso','lats','chest',{dbs:1,names:['DB Pull Over']});
X('DB_RDL','DB Romanian Deadlift','db','comp','hams','glutes erectors',{names:['DB RDL']});
X('DB_BSTANCE_DL','B-Stance DB Deadlift','db','comp','hams','glutes',{uni:true,names:['B-stance DL (db)']});
X('DB_BSS','Bulgarian Split Squat','db','comp','quads glutes','adductors',{uni:true,names:['Bulgarian split squat']});
X('DB_BSS_ELEV','Elevated Bulgarian Split Squat','db','comp','quads glutes','adductors',{uni:true,names:['Elevated BSS']});
X('DB_FFE_SPLIT','Front-Foot Elevated Split Squat','db','comp','quads','glutes adductors',{uni:true,names:['Front Foot Elevated Split Squat']});
X('DB_SPLIT_SQUAT','Split Squat','db','comp','quads','glutes adductors',{uni:true,names:['Split Squats','Split squat']});
X('DB_FFE_LUNGE','Front-Foot Elevated Reverse Lunge','db','comp','quads','glutes adductors',{uni:true,names:['FFE reverse lunge']});
X('DB_DEF_LUNGE','Deficit Reverse Lunge','db','comp','quads glutes','adductors',{uni:true,names:['Rev Def Lunge']});
X('DB_WALK_LUNGE','Walking Lunge','db','comp','quads glutes','adductors',{uni:true,names:['Walking Lunges']});
X('DB_GOBLET','Goblet Squat','db','comp','quads','glutes',{dbs:1});
X('DB_GOBLET_TEMPO','Tempo Goblet Squat (3-1-1)','db','comp','quads','glutes',{dbs:1,names:['3-1-1 Tempo Goblet Squat']});
X('DB_GOBLET_HEEL','Heel-Elevated Goblet Squat','db','comp','quads','glutes',{dbs:1,names:['Heel Elevated Goblet Squat']});
/* ---- plate-loaded ---- */
X('PL_CS_ROW','Plate-Loaded Chest-Supported Row','plates','comp','uback lats','rdelt biceps');
X('CS_ROW_UNSPEC','Chest-Supported Row (old program)','plates','comp','uback lats','rdelt biceps',{names:['Chest Supported Row','Chest Supported Rows'],ask:'PL_CS_ROW'});
X('LEG_PRESS','Leg Press','plates','comp','quads','glutes adductors',{names:['Leg press (2 leg)']});
X('LEG_PRESS_1L','Single-Leg Leg Press','plates','comp','quads glutes','adductors',{uni:true,names:['Leg Press - Single leg','Single leg - Leg Press']});
X('LEVERAGE_SQUAT','Leverage Squat','plates','comp','quads','glutes adductors',{names:['Hack Squat']});
X('PENDULUM_SQUAT','Pendulum Squat','plates','comp','quads','glutes');
X('HS_FLAT_PRESS','Hammer Strength Flat Press','plates','comp','chest','fdelt triceps',{names:['Hammer Strength flat chest press']});
X('HS_INCLINE_PRESS','Hammer Strength Incline Press','plates','comp','chest','fdelt triceps',{e:'uchest',names:['Hammer Strength Incline press']});
X('HS_ROW','Hammer Strength Row','plates','comp','uback lats','rdelt biceps');
X('SEATED_CALF','Seated Calf Raise','plates','iso','calves','');
/* ---- machine stack ---- */
X('MC_SHOULDER_PRESS','Machine Shoulder Press','stack','comp','fdelt','sdelt triceps');
X('MC_CHEST_PRESS','Machine Chest Press','stack','comp','chest','fdelt triceps');
X('PEC_DECK','Pec Deck','stack','iso','chest','',{names:['Pec Deck / Machine Chest Fly']});
X('MC_CHEST_FLY','Machine Chest Fly (other machine)','stack','iso','chest','');
X('MC_LATERAL','Machine Lateral Raise','stack','iso','sdelt','',{names:['Machine lateral raise']});
X('MC_REAR_FLY','Rear Delt Fly Machine','stack','iso','rdelt','uback');
X('MC_ROW','Machine Row','stack','comp','uback lats','rdelt biceps');
X('MC_LOW_ROW','Machine Low Row','stack','comp','lats','uback biceps');
X('MC_PREACHER','Preacher Curl Machine','stack','iso','biceps','brach');
X('LYING_HAM_CURL','Lying Hamstring Curl','stack','iso','hams','',{names:['Laying Hamstring Curls']});
X('HAM_CURL','Hamstring Curl','stack','iso','hams','',{names:['Hamstring Curls']});
X('LEG_EXT','Leg Extension','stack','iso','quads','',{names:['Leg Extensions']});
X('HIP_ADDUCTOR','Hip Adductor Machine','stack','iso','adductors','');
X('HIP_ABDUCTOR','Hip Abductor Machine','stack','iso','abductors','glutes');
X('STANDING_CALF','Standing Calf Raise','stack','iso','calves','');
X('ASSIST_PULLUP','Assisted Pull-Up','assist','comp','lats','uback biceps',{names:['Assisted Pull Up']});
/* ---- cable ---- */
X('LAT_PULLDOWN','Lat Pulldown','stack','comp','lats','uback biceps');
X('NG_PULLDOWN','Neutral-Grip Lat Pulldown','stack','comp','lats','uback biceps',{names:['Neutral Grip Lat Pulldown']});
X('CABLE_ROW','Seated Cable Row','stack','comp','uback lats','rdelt biceps');
X('CABLE_ROW_UNSPEC','Seated Cable Rows (old program)','stack','comp','uback lats','rdelt biceps',{names:['Seated cable rows'],ask:'CABLE_ROW'});
X('CABLE_ROW_WIDE','Wide-Grip Cable Row','stack','comp','uback','lats rdelt biceps',{names:['Wide grip seated cable rows']});
X('CABLE_ROW_1A','Single-Arm Seated Cable Row','stack','comp','lats','uback biceps',{uni:true,names:['Single Arm Seated Cable Rows']});
X('ROPE_LOW_ROW','Low Rope Row','stack','comp','lats','uback biceps',{names:['low rope row']});
X('SA_PULLDOWN','Straight-Arm Cable Pulldown','stack','iso','lats','',{names:['Straight Arm Cable Pulldown']});
X('CABLE_FLY','Cable Chest Fly','stack','iso','chest','',{names:['Cable Machine Fly']});
X('CABLE_FLY_STAND','Standing Cable Fly','stack','iso','chest','',{names:['Standing Cable Flies']});
X('CABLE_LATERAL','Cable Lateral Raise','stack','iso','sdelt','',{uni:true});
X('FACE_PULL','Cable Face Pull','stack','iso','rdelt','uback',{names:['Face Pulls']});
X('CABLE_PRESSDOWN','Cable Triceps Pressdown','stack','iso','triceps','',{names:['Cable Tricep Pressdown']});
X('ROPE_PRESSDOWN','Rope Triceps Pressdown','stack','iso','triceps','',{names:['Rope Tricep Pressdown']});
X('CABLE_OH_TRI','Overhead Cable Triceps Extension','stack','iso','triceps','',{names:['Overhead Cable Tricep Ext']});
X('OH_TRI_UNSPEC','Overhead Triceps Extension (equipment not recorded)','stack','iso','triceps','',{names:['Overhead Tricep Extensions'],ask:'CABLE_OH_TRI'});
X('CABLE_TRI_1A','Single-Arm Cable Triceps Extension','stack','iso','triceps','',{uni:true,names:['Single arm Cable Tricep Ext']});
X('ROPE_TRI_1A','Single-Arm Rope Triceps Extension','stack','iso','triceps','',{uni:true,names:['Single Arm rope Tricep Extension']});
X('CABLE_HAMMER','Cable Hammer Curl','stack','iso','brach','biceps');
/* ---- bodyweight, bands, core ---- */
X('BACK_EXT_GLUTE','Glute-Focused Back Extension','bwplus','iso','glutes','hams erectors',{names:['Back Extension (Glute Focus)']});
X('BACK_EXT_45','45-Degree Back Extension','bwplus','iso','glutes','hams erectors');
X('STIR_POT','Stir the Pot','bwplus','core','core','',{names:['Stir the pot']});
X('PULL_UP','Pull-Up','bwplus','comp','lats','uback biceps');
X('DIP','Dip','bwplus','comp','chest triceps','fdelt');
X('BAND_PULL_APART','Banded Pull-Apart','reps','iso','rdelt','uback',{names:['Banded Pull Apart','Banded Pull Aparts']});
X('PUSH_UP_FULL','Full-ROM Push-Up','reps','comp','chest','fdelt triceps',{names:['Full ROM Push Ups']});
X('PUSH_UP','Push-Up','reps','comp','chest','fdelt triceps',{names:['Push ups']});
X('PUSH_UP_TRI','Triceps Push-Up','reps','comp','triceps','chest fdelt',{names:['Triceps push ups']});
X('INVERTED_ROW','Inverted Row','reps','comp','uback lats','rdelt biceps',{names:['Inverted Rows']});
X('AB_ROLLOUT','Ab Rollout','reps','core','core','',{names:['Ab Roll outs']});
X('HANGING_LEG_RAISE','Hanging Leg Raise','reps','core','core','',{names:['Hanging Leg Lifts']});
X('JUMP_SQUAT','Jump Squat','reps','core','quads','',{names:['Squats/jump']});
X('PLANK_GET_UP','Plank Get-Up','reps','core','core','',{names:['Plank get up']});
X('PRONE_COBRA','Prone Cobra','reps','core','uback','',{names:['Prone cobra']});
X('SIDE_PLANK','Side Plank','reps','core','core','',{names:['Side plank']});
X('LUNGE_JUMP','Lunge Jump','reps','core','quads','glutes',{names:['Lunge jumps']});
X('BICYCLE_ABS','Bicycle Crunch','reps','core','core','',{names:['Bicycle abs']});
X('MTN_CLIMBER','Mountain Climber','reps','core','core','',{names:['Mountain climbers']});

const MUSCLES = {
  chest:'Chest', fdelt:'Front delts', sdelt:'Side delts', rdelt:'Rear delts', lats:'Lats', uback:'Upper and mid-back',
  erectors:'Spinal erectors', biceps:'Biceps', brach:'Brachialis and forearms', triceps:'Triceps', quads:'Quads',
  hams:'Hamstrings', glutes:'Glutes', adductors:'Adductors', abductors:'Abductors', calves:'Calves', core:'Abs and core'
};
const LOADS = {
  bar:'total, bar included', db:'per dumbbell', dbpair:'both dumbbells added', stack:'stack weight', side:'plates per side',
  plates:'total plates, both sides', bw:'bodyweight', bwplus:'added weight', assist:'assistance', reps:'reps only', time:'seconds'
};
window.EXDB = DB; window.EX_BY_NAME = NAMES; window.MUSCLES = MUSCLES; window.LOADS = LOADS;
})();
