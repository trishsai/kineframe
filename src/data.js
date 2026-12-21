export const regions={
 chest:{name:'Chest',view:'front',description:'The pectoral muscles help bring the upper arm across the body.',moves:['pushup','dbpress','bench']},
 shoulders:{name:'Shoulders',view:'front',description:'The deltoids contribute to raising and rotating the arm.',moves:['lateral','press','pushup']},
 arms:{name:'Upper arms',view:'front',description:'The biceps and triceps contribute to elbow movement.',moves:['curl','pushup','press']},
 core:{name:'Core',view:'front',description:'The abdominal muscles help stabilize and move the trunk.',moves:['plank','squat','hinge']},
 quads:{name:'Quadriceps',view:'front',description:'The quadriceps extend the knee.',moves:['squat','goblet']},
 back:{name:'Back',view:'back',description:'The upper back and latissimus contribute to shoulder and shoulder-blade movement.',moves:['row','hinge']},
 glutes:{name:'Glutes',view:'back',description:'The gluteal muscles contribute to hip extension and stability.',moves:['bridge','hinge','squat','goblet']},
 hamstrings:{name:'Hamstrings',view:'back',description:'The hamstrings contribute to hip extension and knee flexion.',moves:['hinge','bridge']},
 calves:{name:'Calves',view:'back',description:'The calf muscles contribute to ankle plantar flexion.',moves:['calf']}
};
// Each pose contains joint angles in degrees. Angles are schematic, in a side view.
export const moves={
 pushup:{name:'Push-up',equipment:'bodyweight',note:'Horizontal pressing with the body supported by hands and feet.',a:[75,145,95,170],b:[75,145,150,170],floor:true},
 dbpress:{name:'Dumbbell floor press',equipment:'dumbbell',note:'Horizontal pressing from the floor, with a shorter available range.',a:[95,175,100,175],b:[95,175,165,175],floor:true},
 bench:{name:'Barbell bench press',equipment:'barbell',note:'Horizontal pressing with a bar and a bench.',a:[95,175,95,175],b:[95,175,165,175],floor:true},
 lateral:{name:'Lateral raise',equipment:'dumbbell',note:'Raise the arms out to the sides. The side-view diagram is illustrative.',a:[0,0,10,175],b:[0,0,90,175]},
 press:{name:'Overhead press',equipment:'dumbbell',note:'Press upward from shoulder height.',a:[0,0,55,175],b:[0,0,165,175]},
 curl:{name:'Biceps curl',equipment:'dumbbell',note:'Bend the elbow while keeping the upper arm relatively still.',a:[0,0,15,175],b:[0,0,125,175]},
 plank:{name:'Plank',equipment:'bodyweight',note:'A static trunk hold. The diagram remains steady through the cycle.',a:[70,160,95,170],b:[70,160,95,170],floor:true},
 squat:{name:'Bodyweight squat',equipment:'bodyweight',note:'Bend at the hips and knees, then return to standing.',a:[0,0,10,175],b:[-28,75,65,115]},
 goblet:{name:'Goblet squat',equipment:'dumbbell',note:'A squat with a weight held near the chest.',a:[0,0,45,175],b:[-28,75,45,115]},
 hinge:{name:'Hip hinge',equipment:'bodyweight',note:'Move the hips back with a small bend at the knees.',a:[0,0,10,175],b:[-55,15,75,160]},
 row:{name:'Dumbbell row',equipment:'dumbbell',note:'Pull the elbow back while the torso stays inclined.',a:[-45,15,80,160],b:[-45,15,15,160]},
 bridge:{name:'Glute bridge',equipment:'bodyweight',note:'Raise the hips from a supine position.',a:[85,80,80,95],b:[65,95,80,115],floor:true},
 calf:{name:'Calf raise',equipment:'bodyweight',note:'Lift the heels while standing.',a:[0,0,10,175],b:[0,0,10,175],calf:true}
};
