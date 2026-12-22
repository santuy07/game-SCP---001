function createSCPPrototypeModel() {
  const scpGroup = new THREE.Group();

  const paleSkinMat = new THREE.MeshStandardMaterial({
    color: 0xd8e2e6,
    roughness: 0.65,
    metalness: 0.1
  });

  const darkMawMat = new THREE.MeshStandardMaterial({
    color: 0x3b0808,
    roughness: 0.8
  });

  const clawMat = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 0.3,
    metalness: 0.5
  });

  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5f0,
    roughness: 0.4
  });

  // Emaciated Torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.95, 10), paleSkinMat);
  torso.position.y = 1.45;
  torso.rotation.x = 0.25;
  scpGroup.add(torso);

  // Faceless Head with Giant Toothed Maw & Glowing Orb
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 2.02, 0.22);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 16), paleSkinMat);
  headGroup.add(head);

  const maw = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.15, 16), darkMawMat);
  maw.rotation.x = Math.PI / 2;
  maw.position.z = 0.18;
  headGroup.add(maw);

  // Ring of Sharp Teeth around Maw
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.055, 5), toothMat);
    tooth.position.set(Math.cos(angle) * 0.15, Math.sin(angle) * 0.15, 0.23);
    tooth.rotation.z = angle + Math.PI / 2;
    headGroup.add(tooth);
  }

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  orb.position.z = 0.22;
  headGroup.add(orb);

  const orbLight = new THREE.PointLight(0xffffff, 1.5, 6);
  orbLight.position.z = 0.35;
  headGroup.add(orbLight);

  scpGroup.add(headGroup);

  // Long Arms with 3 Sharp Black Claws
  [-1, 1].forEach((side) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.32, 1.85, 0.1);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.85, 8), paleSkinMat);
    upperArm.position.set(side * 0.12, -0.35, 0.1);
    upperArm.rotation.z = side * -0.25;
    upperArm.rotation.x = -0.3;
    armGroup.add(upperArm);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.9, 8), paleSkinMat);
    forearm.position.set(side * 0.22, -1.05, 0.35);
    forearm.rotation.x = -0.45;
    armGroup.add(forearm);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.42, 6), clawMat);
      claw.position.set(side * 0.22 + c * 0.03, -1.55, 0.52);
      claw.rotation.x = Math.PI + 0.3;
      armGroup.add(claw);
    }

    scpGroup.add(armGroup);
  });

  // Long Pointed Legs
  [-1, 1].forEach((side) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.18, 1.0, -0.05);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.65, 8), paleSkinMat);
    thigh.position.set(0, -0.25, 0.12);
    thigh.rotation.x = -0.35;
    legGroup.add(thigh);

    const lowerLeg = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.85, 8), clawMat);
    lowerLeg.position.set(0, -0.75, 0.02);
    lowerLeg.rotation.x = Math.PI - 0.15;
    legGroup.add(lowerLeg);

    scpGroup.add(legGroup);
  });

  return scpGroup;
}
