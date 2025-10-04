import React, { useState, useRef, useEffect } from 'react';
import { Rocket, Users, Clock, Globe, Plus, Check, X, AlertCircle, Info, Settings, Trash2, ChevronLeft, ChevronRight, Grid3x3 } from 'lucide-react';
import * as THREE from 'three';

const SpaceHabitatVisualizer = () => {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const habitatGroupRef = useRef(null);
  const celestialBodyRef = useRef(null);
  const raycaster = useRef(new THREE.Raycaster());
  const mouse = useRef(new THREE.Vector2());
  
  const [setupComplete, setSetupComplete] = useState(false);
  const [missionParams, setMissionParams] = useState({
    crewSize: 4,
    duration: 180,
    destination: 'moon'
  });
  
  const [placedModules, setPlacedModules] = useState([]);
  const [selectedModule, setSelectedModule] = useState(null);
  const [showInfo, setShowInfo] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [missionAssessment, setMissionAssessment] = useState(null);
  const [leftPanelWidth, setLeftPanelWidth] = useState(320);
  const [rightPanelWidth, setRightPanelWidth] = useState(320);
  const [isResizingLeft, setIsResizingLeft] = useState(false);
  const [isResizingRight, setIsResizingRight] = useState(false);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [draggingModule, setDraggingModule] = useState(null);
  const [previewPosition, setPreviewPosition] = useState(null);
  const [validPlacement, setValidPlacement] = useState(false);

  const moduleLibrary = [
    { id: 'command', name: 'Command & Control Core', type: 'mandatory', baseVolume: 25, minVolume: 20, color: '#EF4444', description: 'Central command, communications, emergency systems', crewScaling: false, nasaRef: 'Essential systems hub' },
    { id: 'sleep', name: 'Sleep Quarters', type: 'habitation', baseVolume: 2.5, minVolume: 2.0, color: '#6366F1', description: 'Individual crew sleeping compartments', crewScaling: true, nasaRef: 'HIDH: 2.0-2.5 m³/person' },
    { id: 'hygiene', name: 'Hygiene Module', type: 'habitation', baseVolume: 3.5, minVolume: 3.0, color: '#06B6D4', description: 'Waste management, personal hygiene', crewScaling: false, nasaRef: 'HIDH: Minimum 3.0 m³' },
    { id: 'galley', name: 'Galley/Food Prep', type: 'habitation', baseVolume: 6, minVolume: 5, color: '#F59E0B', description: 'Food storage, preparation, dining', crewScaling: false, nasaRef: 'HIDH: 5-7 m³ recommended' },
    { id: 'exercise', name: 'Exercise & Health', type: 'habitation', baseVolume: 10, minVolume: 8, color: '#10B981', description: 'Exercise equipment, health monitoring', crewScaling: false, nasaRef: 'HIDH: Minimum 8 m³' },
    { id: 'medical', name: 'Medical Bay', type: 'operational', baseVolume: 5, minVolume: 4, color: '#EC4899', description: 'Medical equipment, examination, treatment', crewScaling: false, nasaRef: 'HIDH: 4-6 m³' },
    { id: 'lab', name: 'Science Lab', type: 'operational', baseVolume: 12, minVolume: 10, color: '#8B5CF6', description: 'Research, experiments, analysis', crewScaling: false, nasaRef: 'Mission dependent' },
    { id: 'workspace', name: 'Work/Operations', type: 'operational', baseVolume: 4, minVolume: 3, color: '#A855F7', description: 'Mission operations, maintenance', crewScaling: true, nasaRef: 'HIDH: 3-4 m³/person' },
    { id: 'recreation', name: 'Recreation Area', type: 'habitation', baseVolume: 8, minVolume: 6, color: '#14B8A6', description: 'Crew recreation, social activities', crewScaling: false, nasaRef: 'HIDH: 6-10 m³' },
    { id: 'stowage', name: 'Stowage/Cargo', type: 'utility', baseVolume: 15, minVolume: 10, color: '#78716C', description: 'Equipment, supplies, cargo storage', crewScaling: true, nasaRef: 'TR-20200002973' },
    { id: 'lifesupport', name: 'Life Support Systems', type: 'utility', baseVolume: 12, minVolume: 10, color: '#0EA5E9', description: 'ECLSS, air/water recycling, thermal', crewScaling: false, nasaRef: 'HIDH: Critical systems' },
    { id: 'airlock', name: 'Airlock/EVA Prep', type: 'utility', baseVolume: 8, minVolume: 6, color: '#64748B', description: 'EVA preparation, spacesuit storage', crewScaling: false, nasaRef: 'HIDH: 6-10 m³' },
    { id: 'power', name: 'Power Systems', type: 'utility', baseVolume: 10, minVolume: 8, color: '#FBBF24', description: 'Power generation, distribution', crewScaling: false, nasaRef: 'Mission critical' }
  ];

  const celestialBodies = [
    { id: 'moon', name: 'Lunar Orbit/Surface', radius: 10, color: 0x999999, glow: 0x555555 },
    { id: 'mars', name: 'Mars Orbit/Surface', radius: 12, color: 0xDD5522, glow: 0x883311 },
    { id: 'earth', name: 'Earth Orbit', radius: 20, color: 0x2266BB, glow: 0x4488FF },
    { id: 'station', name: 'Deep Space Station', radius: 0, color: 0x000000, glow: 0x000000 }
  ];

  const GRID_SIZE = 3;

  const getRecommendedVolume = (module) => {
    return module.crewScaling ? module.baseVolume * missionParams.crewSize : module.baseVolume;
  };

  const checkModuleValidity = (module) => {
    if (!module || !module.volume) return false;
    const template = moduleLibrary.find(m => m.id === module.moduleType);
    if (!template) return false;
    const minVol = template.crewScaling ? template.minVolume * missionParams.crewSize : template.minVolume;
    return module.volume >= minVol;
  };

  const isPositionOccupied = (x, y, z) => {
    return placedModules.some(m => 
      m.gridPosition.x === x && m.gridPosition.y === y && m.gridPosition.z === z
    );
  };

  const isAdjacentToExisting = (x, y, z) => {
    if (placedModules.length === 0) return true;
    
    const adjacentOffsets = [
      [1, 0, 0], [-1, 0, 0],
      [0, 1, 0], [0, -1, 0],
      [0, 0, 1], [0, 0, -1]
    ];
    
    return adjacentOffsets.some(([dx, dy, dz]) => 
      placedModules.some(m => 
        m.gridPosition.x === x + dx && 
        m.gridPosition.y === y + dy && 
        m.gridPosition.z === z + dz
      )
    );
  };

  const canPlaceModule = (x, y, z) => {
    return !isPositionOccupied(x, y, z) && isAdjacentToExisting(x, y, z);
  };

  const assessMission = () => {
    if (placedModules.length === 0) return null;
    
    const totalVolume = placedModules.reduce((sum, m) => sum + (m.volume || 0), 0);
    const volumePerCrew = totalVolume / missionParams.crewSize;
    
    const hasCommand = placedModules.some(m => m.moduleType === 'command');
    const hasSleep = placedModules.some(m => m.moduleType === 'sleep');
    const hasHygiene = placedModules.some(m => m.moduleType === 'hygiene');
    const hasLifeSupport = placedModules.some(m => m.moduleType === 'lifesupport');
    const hasGalley = placedModules.some(m => m.moduleType === 'galley');
    
    const validModules = placedModules.filter(m => checkModuleValidity(m)).length;
    const totalModules = placedModules.length;
    
    let suitableFor = [];
    let concerns = [];
    
    if (!hasCommand) concerns.push('Missing mandatory Command & Control core');
    if (!hasSleep) concerns.push('No sleep quarters');
    if (!hasHygiene) concerns.push('No hygiene');
    if (!hasLifeSupport) concerns.push('No life support');
    
    if (volumePerCrew < 20) {
      concerns.push('Critically low volume');
    } else if (volumePerCrew < 25) {
      concerns.push('Below NASA minimum');
      suitableFor.push('Emergency only');
    } else if (volumePerCrew < 50) {
      suitableFor.push('Short-term (<30d)');
      if (hasGalley && validModules === totalModules) {
        suitableFor.push('Medium-term (30-180d)');
      }
    } else {
      suitableFor.push('Short/Medium-term');
      if (validModules === totalModules && hasGalley) {
        suitableFor.push('Long-duration (>180d)');
      }
    }
    
    return {
      volumePerCrew: volumePerCrew.toFixed(1),
      totalVolume: totalVolume.toFixed(1),
      validModules,
      totalModules,
      suitableFor,
      concerns
    };
  };

  useEffect(() => {
    if (setupComplete && placedModules.length > 0) {
      setMissionAssessment(assessMission());
    } else {
      setMissionAssessment(null);
    }
  }, [placedModules, missionParams, setupComplete]);

  const startDraggingModule = (moduleType) => {
    const template = moduleLibrary.find(m => m.id === moduleType);
    const recommendedVol = getRecommendedVolume(template);
    const side = Math.pow(recommendedVol, 1/3);
    
    setDraggingModule({
      moduleType: template.id,
      name: template.name,
      type: template.type,
      color: template.color,
      volume: recommendedVol,
      dimensions: { width: side, height: side, depth: side },
      crewScaling: template.crewScaling,
      nasaRef: template.nasaRef
    });
  };

  const handleRemoveModule = (id) => {
    setPlacedModules(placedModules.filter(m => m.id !== id));
    if (selectedModule === id) setSelectedModule(null);
  };

  const updateModuleVolume = (id, newVolume) => {
    const vol = Math.max(1, parseFloat(newVolume) || 1);
    const side = Math.pow(vol, 1/3);
    setPlacedModules(placedModules.map(m => 
      m.id === id ? { ...m, volume: vol, dimensions: { width: side, height: side, depth: side } } : m
    ));
  };

  const completeSetup = () => {
    setSetupComplete(true);
    const template = moduleLibrary.find(m => m.id === 'command');
    const recommendedVol = getRecommendedVolume(template);
    const side = Math.pow(recommendedVol, 1/3);
    
    setTimeout(() => {
      setPlacedModules([{
        id: Date.now(),
        moduleType: 'command',
        name: template.name,
        type: template.type,
        color: template.color,
        volume: recommendedVol,
        gridPosition: { x: 0, y: 0, z: 0 },
        position: { x: 0, y: 0, z: 0 },
        dimensions: { width: side, height: side, depth: side },
        crewScaling: template.crewScaling,
        nasaRef: template.nasaRef
      }]);
    }, 100);
  };

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isResizingLeft) {
        const newWidth = Math.max(200, Math.min(600, e.clientX));
        setLeftPanelWidth(newWidth);
      }
      if (isResizingRight) {
        const newWidth = Math.max(200, Math.min(600, window.innerWidth - e.clientX));
        setRightPanelWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizingLeft(false);
      setIsResizingRight(false);
    };

    if (isResizingLeft || isResizingRight) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingLeft, isResizingRight]);

  useEffect(() => {
    if (!mountRef.current || !setupComplete) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a1a);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(60, mountRef.current.clientWidth / mountRef.current.clientHeight, 0.1, 10000);
    camera.position.set(20, 20, 20);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const sunLight = new THREE.DirectionalLight(0xffffff, 0.8);
    sunLight.position.set(50, 50, 50);
    scene.add(sunLight);

    const gridSize = 30;
    const gridDivisions = gridSize / GRID_SIZE;
    const gridHelper = new THREE.GridHelper(gridSize, gridDivisions, 0x4488ff, 0x333355);
    scene.add(gridHelper);

    const verticalGridMaterial = new THREE.LineBasicMaterial({ color: 0x222244, transparent: true, opacity: 0.3 });
    for (let i = -gridDivisions / 2; i <= gridDivisions / 2; i++) {
      const positions = [];
      positions.push(i * GRID_SIZE, -gridSize / 2, -gridSize / 2);
      positions.push(i * GRID_SIZE, gridSize / 2, -gridSize / 2);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      scene.add(new THREE.Line(geometry, verticalGridMaterial));
    }

    const axesHelper = new THREE.AxesHelper(15);
    scene.add(axesHelper);

    const habitatGroup = new THREE.Group();
    scene.add(habitatGroup);
    habitatGroupRef.current = habitatGroup;

    let animationId;
    const animate = () => {
      animationId = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!mountRef.current) return;
      camera.aspect = mountRef.current.clientWidth / mountRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    let isDragging = false;
    let prevMouse = { x: 0, y: 0 };

    const onMouseDown = (e) => {
      if (draggingModule) return;
      isDragging = true;
      prevMouse = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e) => {
      if (draggingModule && mountRef.current) {
        const rect = mountRef.current.getBoundingClientRect();
        mouse.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.current.setFromCamera(mouse.current, camera);
        
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const intersection = new THREE.Vector3();
        raycaster.current.ray.intersectPlane(plane, intersection);

        if (intersection) {
          const snappedX = Math.round(intersection.x / GRID_SIZE) * GRID_SIZE;
          const snappedY = Math.round(intersection.y / GRID_SIZE) * GRID_SIZE;
          const snappedZ = Math.round(intersection.z / GRID_SIZE) * GRID_SIZE;

          const gridX = Math.round(snappedX / GRID_SIZE);
          const gridY = Math.round(snappedY / GRID_SIZE);
          const gridZ = Math.round(snappedZ / GRID_SIZE);

          setPreviewPosition({ x: snappedX, y: snappedY, z: snappedZ });
          setValidPlacement(canPlaceModule(gridX, gridY, gridZ));
        }
        return;
      }

      if (!isDragging) return;
      const deltaX = (e.clientX - prevMouse.x) * 0.01;
      const deltaY = (e.clientY - prevMouse.y) * 0.01;
      
      camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), -deltaX);
      
      const right = new THREE.Vector3();
      camera.getWorldDirection(right);
      right.cross(camera.up).normalize();
      
      const newPos = camera.position.clone();
      newPos.applyAxisAngle(right, -deltaY);
      
      if (newPos.y > 1) {
        camera.position.copy(newPos);
      }
      
      camera.lookAt(0, 0, 0);
      prevMouse = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => { 
      isDragging = false;
      
      if (draggingModule && previewPosition && validPlacement) {
        const gridX = Math.round(previewPosition.x / GRID_SIZE);
        const gridY = Math.round(previewPosition.y / GRID_SIZE);
        const gridZ = Math.round(previewPosition.z / GRID_SIZE);

        setPlacedModules([...placedModules, {
          id: Date.now(),
          ...draggingModule,
          gridPosition: { x: gridX, y: gridY, z: gridZ },
          position: { x: previewPosition.x, y: previewPosition.y, z: previewPosition.z }
        }]);
      }
      
      setDraggingModule(null);
      setPreviewPosition(null);
      setValidPlacement(false);
    };

    const onWheel = (e) => {
      e.preventDefault();
      const zoomSpeed = 2;
      const direction = new THREE.Vector3();
      camera.position.sub(new THREE.Vector3(0, 0, 0)).normalize();
      
      if (e.deltaY < 0) {
        camera.position.multiplyScalar(0.9);
      } else {
        camera.position.multiplyScalar(1.1);
      }
      
      if (camera.position.length() < 10) {
        camera.position.normalize().multiplyScalar(10);
      }
      if (camera.position.length() > 100) {
        camera.position.normalize().multiplyScalar(100);
      }
      
      camera.lookAt(0, 0, 0);
    };

    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('wheel', onWheel);

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      if (mountRef.current && renderer.domElement) mountRef.current.removeChild(renderer.domElement);
      renderer.dispose();
    };
  }, [setupComplete, draggingModule, previewPosition, validPlacement, placedModules]);

  useEffect(() => {
    if (!habitatGroupRef.current || !setupComplete) return;

    while (habitatGroupRef.current.children.length > 0) {
      const child = habitatGroupRef.current.children[0];
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
      habitatGroupRef.current.remove(child);
    }

    placedModules.forEach((module) => {
      const isValid = checkModuleValidity(module);
      const geometry = new THREE.BoxGeometry(
        module.dimensions.width, 
        module.dimensions.height, 
        module.dimensions.depth
      );
      const material = new THREE.MeshPhongMaterial({
        color: module.color,
        transparent: true,
        opacity: selectedModule === module.id ? 0.95 : 0.85,
        emissive: isValid ? 0x003300 : 0x330000,
        emissiveIntensity: 0.3
      });
      
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(module.position.x, module.position.y, module.position.z);
      
      const edges = new THREE.EdgesGeometry(geometry);
      const edgeLines = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ 
        color: selectedModule === module.id ? 0xFFFF00 : (isValid ? 0x00FF88 : 0xFF4444),
        linewidth: 2
      }));
      mesh.add(edgeLines);
      
      habitatGroupRef.current.add(mesh);
    });

    if (draggingModule && previewPosition) {
      const geometry = new THREE.BoxGeometry(
        draggingModule.dimensions.width,
        draggingModule.dimensions.height,
        draggingModule.dimensions.depth
      );
      const material = new THREE.MeshPhongMaterial({
        color: draggingModule.color,
        transparent: true,
        opacity: 0.5,
        emissive: validPlacement ? 0x00FF00 : 0xFF0000,
        emissiveIntensity: 0.5
      });
      
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(previewPosition.x, previewPosition.y, previewPosition.z);
      
      const edges = new THREE.EdgesGeometry(geometry);
      const edgeLines = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ 
        color: validPlacement ? 0x00FF00 : 0xFF0000,
        linewidth: 2
      }));
      mesh.add(edgeLines);
      
      habitatGroupRef.current.add(mesh);
    }
  }, [placedModules, selectedModule, setupComplete, draggingModule, previewPosition, validPlacement]);

  if (!setupComplete) {
    return (
      <div className="w-full h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 text-white flex items-center justify-center p-8">
        <div className="max-w-2xl w-full bg-slate-800/90 backdrop-blur rounded-xl shadow-2xl p-8 border border-slate-700">
          <div className="flex items-center gap-3 mb-6">
            <Rocket className="w-10 h-10 text-blue-400" />
            <div>
              <h1 className="text-3xl font-bold">Space Habitat Layout Visualizer</h1>
              <p className="text-slate-300 text-sm mt-1">NASA-Based Modular Habitat Designer</p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="flex items-center gap-2 text-sm font-semibold mb-2">
                <Users className="w-4 h-4" />
                Crew Size: {missionParams.crewSize}
              </label>
              <input type="range" min="1" max="12" value={missionParams.crewSize}
                onChange={(e) => setMissionParams({...missionParams, crewSize: parseInt(e.target.value)})} className="w-full" />
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-semibold mb-2">
                <Clock className="w-4 h-4" />
                Mission Duration: {missionParams.duration} days
              </label>
              <input type="range" min="7" max="730" step="7" value={missionParams.duration}
                onChange={(e) => setMissionParams({...missionParams, duration: parseInt(e.target.value)})} className="w-full" />
            </div>

            <div>
              <label className="flex items-center gap-2 text-sm font-semibold mb-2">
                <Globe className="w-4 h-4" />
                Destination/Environment
              </label>
              <select value={missionParams.destination}
                onChange={(e) => setMissionParams({...missionParams, destination: e.target.value})}
                className="w-full bg-slate-700 rounded px-3 py-2 border border-slate-600">
                {celestialBodies.map(body => <option key={body.id} value={body.id}>{body.name}</option>)}
              </select>
            </div>

            <button onClick={completeSetup}
              className="w-full bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded-lg font-semibold flex items-center justify-center gap-2">
              <Check className="w-5 h-5" />
              Begin Design
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-screen bg-slate-950 text-white flex flex-col">
      <div className="bg-slate-900 border-b border-slate-700 px-4 py-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Rocket className="w-5 h-5 text-blue-400" />
              <span className="font-bold text-sm">Space Habitat Visualizer</span>
            </div>
            <div className="h-4 w-px bg-slate-700"></div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-300">Crew: <strong>{missionParams.crewSize}</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-300">Duration: <strong>{missionParams.duration}d</strong></span>
              </div>
              <div className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-300"><strong>{celestialBodies.find(b => b.id === missionParams.destination)?.name}</strong></span>
              </div>
            </div>
          </div>

          {missionAssessment && (
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-3">
                <div>
                  <span className="text-slate-400">Total: </span>
                  <strong className="text-white">{missionAssessment.totalVolume} m³</strong>
                </div>
                <div>
                  <span className="text-slate-400">Per Crew: </span>
                  <strong className="text-white">{missionAssessment.volumePerCrew} m³</strong>
                </div>
                <div>
                  <span className="text-slate-400">Valid: </span>
                  <strong className={missionAssessment.validModules === missionAssessment.totalModules ? 'text-green-400' : 'text-red-400'}>
                    {missionAssessment.validModules}/{missionAssessment.totalModules}
                  </strong>
                </div>
              </div>

              {missionAssessment.suitableFor.length > 0 && (
                <div className="flex items-center gap-1">
                  <span className="text-green-400 text-xs">✓</span>
                  <span className="text-green-300 text-xs">{missionAssessment.suitableFor[0]}</span>
                </div>
              )}

              {missionAssessment.concerns.length > 0 && (
                <div className="flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 text-red-400" />
                  <span className="text-red-300 text-xs">{missionAssessment.concerns.length} concern{missionAssessment.concerns.length > 1 ? 's' : ''}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden relative">
        {!leftCollapsed && (
          <div style={{ width: leftPanelWidth }} className="bg-slate-900 border-r border-slate-700 overflow-y-auto flex-shrink-0">
            <div className="p-3 border-b border-slate-700 bg-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Grid3x3 className="w-4 h-4" />
                <h2 className="font-bold text-sm">Module Library</h2>
              </div>
              <button onClick={() => setLeftCollapsed(true)} className="p-1 hover:bg-slate-700 rounded">
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2 space-y-1.5">
              {moduleLibrary.map(mod => (
                <div key={mod.id} className="bg-slate-800 rounded-lg p-2.5 cursor-pointer hover:bg-slate-700 border border-slate-700"
                  onClick={() => startDraggingModule(mod.id)}>
                  <div className="flex items-start justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded" style={{ backgroundColor: mod.color }} />
                      <div>
                        <div className="font-semibold text-xs">{mod.name}</div>
                        <div className="text-xs text-slate-500">{mod.type}</div>
                      </div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-slate-500" />
                  </div>
                  <p className="text-xs text-slate-400 leading-tight">{mod.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {leftCollapsed && (
          <button onClick={() => setLeftCollapsed(false)} 
            className="absolute left-0 top-1/2 -translate-y-1/2 z-10 bg-slate-800 border border-slate-700 rounded-r p-2 hover:bg-slate-700">
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {!leftCollapsed && (
          <div 
            className="w-1 bg-slate-700 cursor-col-resize hover:bg-blue-500 transition-colors flex-shrink-0"
            onMouseDown={() => setIsResizingLeft(true)}
          />
        )}

        <div className="flex-1 relative">
          <div ref={mountRef} className="w-full h-full" />
          {showInfo && (
            <div className="absolute top-4 left-4 bg-blue-900/90 backdrop-blur border border-blue-700 rounded-lg px-3 py-2 text-xs z-10">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold mb-1">🏗️ 3D Grid Construction Mode</p>
                  <p className="text-blue-200">Click modules to drag • Must be adjacent • Green = valid, Red = invalid</p>
                </div>
                <button onClick={() => setShowInfo(false)} className="text-blue-200 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          {draggingModule && (
            <div className="absolute top-4 right-4 bg-yellow-900/90 backdrop-blur border border-yellow-700 rounded-lg px-3 py-2 text-xs z-10">
              <p className="font-semibold text-yellow-200">Placing: {draggingModule.name}</p>
              <p className="text-yellow-300 text-xs mt-1">
                {validPlacement ? '✓ Valid placement' : '⚠ Must be adjacent to existing modules'}
              </p>
            </div>
          )}
        </div>

        {!rightCollapsed && (
          <div 
            className="w-1 bg-slate-700 cursor-col-resize hover:bg-blue-500 transition-colors flex-shrink-0"
            onMouseDown={() => setIsResizingRight(true)}
          />
        )}

        {!rightCollapsed && (
          <div style={{ width: rightPanelWidth }} className="bg-slate-900 border-l border-slate-700 overflow-y-auto flex-shrink-0">
            <div className="p-3 border-b border-slate-700 bg-slate-800 flex items-center justify-between">
              <h2 className="font-bold text-sm">Placed Modules ({placedModules.length})</h2>
              <button onClick={() => setRightCollapsed(true)} className="p-1 hover:bg-slate-700 rounded">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {placedModules.length === 0 ? (
              <div className="p-4 text-center text-slate-500 text-xs">
                <p>No modules yet</p>
                <p className="mt-1">Click to drag from library</p>
              </div>
            ) : (
              <div className="p-2 space-y-1.5">
                {placedModules.map(mod => {
                  const isValid = checkModuleValidity(mod);
                  const template = moduleLibrary.find(m => m.id === mod.moduleType);
                  const minVol = template ? (template.crewScaling ? template.minVolume * missionParams.crewSize : template.minVolume) : 0;
                  
                  return (
                    <div key={mod.id} className={`bg-slate-800 rounded-lg p-2.5 border ${selectedModule === mod.id ? 'border-yellow-500' : 'border-slate-700'}`}>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded" style={{ backgroundColor: mod.color }} />
                          <div>
                            <div className="font-semibold text-xs">{mod.name}</div>
                            <div className="text-xs text-slate-500">Grid: ({mod.gridPosition.x}, {mod.gridPosition.y}, {mod.gridPosition.z})</div>
                          </div>
                        </div>
                        <button onClick={() => handleRemoveModule(mod.id)} className="p-0.5 hover:bg-slate-700 rounded">
                          <Trash2 className="w-3 h-3 text-slate-500" />
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <div>
                          <label className="text-xs text-slate-400 block mb-1">Volume (m³)</label>
                          <input type="number" value={mod.volume ? mod.volume.toFixed(1) : '0.0'}
                            onChange={(e) => updateModuleVolume(mod.id, e.target.value)}
                            className="w-full px-2 py-1 bg-slate-700 rounded text-xs" step="0.5" min="1" />
                        </div>

                        <div className={`text-xs px-2 py-1 rounded ${isValid ? 'bg-green-900/30 text-green-300' : 'bg-red-900/30 text-red-300'}`}>
                          {isValid ? '✓' : '⚠'} Min: {minVol.toFixed(1)} m³
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {rightCollapsed && (
          <button onClick={() => setRightCollapsed(false)} 
            className="absolute right-0 top-1/2 -translate-y-1/2 z-10 bg-slate-800 border border-slate-700 rounded-l p-2 hover:bg-slate-700">
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default SpaceHabitatVisualizer;