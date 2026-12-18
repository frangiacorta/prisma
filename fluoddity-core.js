// Fluoddity3D, Jesse Gelders, MIT. See legion/LICENSE.
// aphid91/Fluoddity3D@3d0ab24630c56c3e7c65267ea7637c7646c48d78
// shaders/fourier6_6.glsl and entity_update.glsl. GLSL ES requires explicit
// floating-point literals and casts where desktop GLSL promotes integers.
export const behaviour=String.raw`struct FourierCenter {
    vec4 frequency;       // first 4 frequency dimensions
    vec4 amplitude;       // first 4 amplitude/weight dimensions
    vec2 frequency_ext;   // extra 2 frequency dimensions (dims 5-6)
    vec2 amplitude_ext;   // extra 2 amplitude/weight dimensions (channels 5-6)
};
void fourier_noise_6(FourierCenter[10] centers, vec4 pos_lo, vec2 pos_hi,
                     out vec4 result_lo, out vec2 result_hi) {
    result_lo = vec4(0.0);
    result_hi = vec2(0.0);

    for(int i = 0; i < 10; i++) {
        // Compute phase from 6D dot product
        float phase = dot(pos_lo, centers[i].frequency)
                    + dot(pos_hi, centers[i].frequency_ext);

        float phase_offset = 2.*float(i) * 0.6283 + centers[i].amplitude.w * 3.14159;

        // Basis for first 4 output channels (same as fourier_noise)
        vec4 basis_lo = vec4(
            sin(phase + phase_offset),
            cos(phase + phase_offset * 0.7),
            sin(phase * 2.0 + phase_offset * 1.3),
            cos(phase * 2.0 + phase_offset * 0.5)
        );
        // Basis for output channels 5-6 (third harmonic)
        vec2 basis_hi = vec2(
            sin(phase * 3.0 + phase_offset * 1.7),
            cos(phase * 3.0 + phase_offset * 0.3)
        );

        result_lo += centers[i].amplitude * basis_lo;
        result_hi += centers[i].amplitude_ext * basis_hi;
    }
}

// PCG hash - bit-exact across all platforms
uint pcg_hash(uint seed) {
    uint state = seed * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
}

float hash(vec2 co){
    uvec2 u = uvec2(floatBitsToUint(co.x), floatBitsToUint(co.y));
    uint h = pcg_hash(u.x ^ pcg_hash(u.y));
    return float(h) / float(0xffffffffu);
}

vec4 hash4(vec2 co){
    return vec4(
        hash(co),
        hash(co*-1.+5.),
        hash(co.yx-100.),
        hash(co.yx*-1. + 25.)
    );
}
struct Rule {
    FourierCenter centers[10];
};
int get_symmetry_mode() {
    return DISABLE_SYMMETRY ? 0 : 1;
}
void mutate_rule(inout Rule current_rule,float amount,float cohort){
    float seed = hash(current_rule.centers[4].frequency.xy+current_rule.centers[7].amplitude.yx+current_rule.centers[1].frequency.zw)+cohort;

    for(int i = 0; i < 10; i++) {
        vec4 amp_mutation = amount * (-1.0 + 2.0 * hash4(-.5+vec2(-float(i)+seed,i)));
        current_rule.centers[i].amplitude += amp_mutation;
        current_rule.centers[i].frequency *= 1. + amount * 0.5 * (hash(vec2(seed,i))-.5);

        // Mutate extension fields (dims 5-6)
        vec2 amp_ext_mutation = amount * (-1.0 + 2.0 * vec2(
            hash(vec2(seed + 100.0, float(i))),
            hash(vec2(seed + 200.0, float(i)))
        ));
        current_rule.centers[i].amplitude_ext += amp_ext_mutation;
        current_rule.centers[i].frequency_ext *= 1. + amount * 0.5 * (hash(vec2(seed + 300.0, float(i))) - .5);
    }
}


vec3 w_reflect(vec3 p){ return vec3(p.x, p.y, -p.z); } // negate w (the chiral axis)
//reflect across the boundary [-1,1] to keep particle positions from leaving the canvas
float edgeflect(float x){
    return sign(x)*(1.-abs(1.-abs(x)));
}

//Somewhat arbitrary generator of functions with 6 float inputs and 6 float outputs.
//6-output version: 6 float inputs (L.xyz, R.xyz) -> 6 float outputs (result_lo.xyzw, result_hi.xy)
void black_box_6(vec3 L,vec3 R,Rule rule, out vec4 result_lo, out vec2 result_hi){
    fourier_noise_6(rule.centers, vec4(L.xy, R.xy), vec2(L.z, R.z), result_lo, result_hi);
}



//This function determines entity output by plugging sensor values into the 6D
//noise function black_box_6().
//The calculation is performed twice, once in mirrored coordinates, and the two
//values are combined (even in u,v; odd in w). This keeps entities from
//displaying clockwise/counterclockwise bias.
//PARAMETERS:
//--L and R: velocity field measurements from left sensor and right sensor (vec3: xy=plane, z=normal).
//--rule: coefficients for the noise function that dictates entity behavior.
//--pos: entity position (for parameter sweeps)
//--cohort: entity cohort (for parameter sweeps)
//RETURNS:
//--force: A "push" vector in tangent-plane coords (xy=plane, z=normal).
//--strafe: A "hop" vector in tangent-plane coords.
//--color: vec2 to be used as parameters in a coloring function
void calculate_entity_behavior(vec3 L, vec3 R, Rule rule, vec2 pos, float cohort, out vec3 force, out vec3 strafe, out vec2 color){

    //L *= vec3(1,-1,1);
    //R *= vec3(1,-1,1);
    vec4 base_lo, mirror_lo;
    vec2 base_hi, mirror_hi;
    black_box_6(L, R, rule, base_lo, base_hi);

    int sym = get_symmetry_mode();
    if (sym == 0) {
        // No symmetry — skip mirror pass
        mirror_lo = vec4(0); mirror_hi = vec2(0);
    } else if (sym == 1) {
        // Dorsoventral: w-reflect, no L/R swap
        black_box_6(w_reflect(L), w_reflect(R), rule, mirror_lo, mirror_hi);
    } else {
        // Sagittal (bilateral): w-reflect + swap L<->R
        black_box_6(w_reflect(R), w_reflect(L), rule, mirror_lo, mirror_hi);
    }

    //Combine base and mirror terms: u,v even; w odd
    force = vec3(
        base_lo.x + mirror_lo.x,   // u: even
        base_lo.y + mirror_lo.y,   // v: even
        base_hi.x - mirror_hi.x    // w: odd
    );
    strafe = vec3(
        base_lo.z + mirror_lo.z,   // u: even
        base_lo.w + mirror_lo.w,   // v: even
        base_hi.y - mirror_hi.y    // w: odd
    );

    float axial_strength = calculate_setting(AXIAL_FORCE_SETTING,pos,cohort);
    float lateral_strength = calculate_setting(LATERAL_FORCE_SETTING,pos,cohort);
    force = force * vec3(axial_strength,lateral_strength,axial_strength);//rescale outputs
    strafe = strafe*vec3(axial_strength,lateral_strength,axial_strength);//rescale outputs

    color = base_lo.xy + mirror_lo.xy;
}
//`;
