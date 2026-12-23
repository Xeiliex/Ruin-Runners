// Traversable-ruin kit registry. Every piece declares its traversal
// contract: standable rects (sim px, relative to piece origin at ground
// tier), solid colliders, mutable family, draw calls, footprint.
// Rects are gameplay truth; mesh/dressing aligns to them.
export interface KitRect { dx: number; y: number; w: number }
export interface KitPiece {
  pieceId: string; label: string; cls: string;
  rects: KitRect[]; solids: { dx: number; r: number }[];
  mutable: 'none' | 'voxel-destructible' | 'waystone-masonry' | 'timber-barricade' | 'resonance';
  dc: number; footprint: [number, number]; asset: string;
}
export const KIT: KitPiece[] = [
  { pieceId:'broken-bridge-span', label:'Broken Bridge Span', cls:'span', rects:[{dx:0,y:462,w:230}], solids:[], mutable:'waystone-masonry', dc:3, footprint:[4.4,2.6], asset:'procedural:ArchitecturalAssembly' },
  { pieceId:'arch-bridge-span', label:'Arch Bridge Span', cls:'span', rects:[{dx:0,y:342,w:225}], solids:[], mutable:'waystone-masonry', dc:3, footprint:[4.3,2.6], asset:'procedural:ArchitecturalAssembly' },
  { pieceId:'stone-stair-flight', label:'Stone Stair Flight', cls:'stair', rects:[{dx:0,y:522,w:70},{dx:60,y:462,w:70},{dx:120,y:402,w:70},{dx:180,y:342,w:80}], solids:[], mutable:'waystone-masonry', dc:4, footprint:[5,2.2], asset:'voxel:TollhouseArchitectureKit' },
  { pieceId:'terrace-wall-top', label:'Terrace Wall + Top', cls:'stair', rects:[{dx:0,y:462,w:220}], solids:[{dx:10,r:18}], mutable:'waystone-masonry', dc:3, footprint:[4.2,2.4], asset:'voxel:TollhouseArchitectureKit' },
  { pieceId:'waystone-arch-top', label:'Waystone Arch (walk on)', cls:'arch', rects:[{dx:0,y:342,w:215}], solids:[{dx:8,r:16},{dx:200,r:16}], mutable:'waystone-masonry', dc:2, footprint:[4.1,1.8], asset:'glb:tollhouse_waystone_arch' },
  { pieceId:'bramble-arch', label:'Bramble Arch (through)', cls:'arch', rects:[], solids:[{dx:6,r:14},{dx:150,r:14}], mutable:'resonance', dc:1, footprint:[3,1.6], asset:'glb:bramble_arch' },
  { pieceId:'gatehouse-balcony', label:'Gatehouse Balcony', cls:'tower', rects:[{dx:0,y:228,w:235}], solids:[], mutable:'none', dc:2, footprint:[4.5,2.6], asset:'glb:mossbound_toll_gatehouse' },
  { pieceId:'destructible-pillar', label:'Destructible Pillar', cls:'cover', rects:[], solids:[{dx:0,r:22}], mutable:'voxel-destructible', dc:2, footprint:[0.9,0.9], asset:'voxel:VoxelAssets' },
  { pieceId:'crate-stack', label:'Crate Stack', cls:'cover', rects:[{dx:0,y:522,w:90}], solids:[{dx:45,r:30}], mutable:'voxel-destructible', dc:2, footprint:[1.7,1.4], asset:'glb:crates_sacks' },
  { pieceId:'collapsed-arch-ledge', label:'Collapsed Arch Ledge', cls:'arch', rects:[{dx:0,y:462,w:225}], solids:[], mutable:'voxel-destructible', dc:3, footprint:[4.3,2.2], asset:'voxel:VoxelAssets' },
  { pieceId:'rear-wall-walk', label:'Rear Wall Walk', cls:'wall', rects:[{dx:0,y:342,w:240}], solids:[], mutable:'voxel-destructible', dc:4, footprint:[4.6,1.2], asset:'voxel:TollhouseArchitectureKit' },
  { pieceId:'root-arch-road', label:'Root Arch over Road', cls:'road', rects:[], solids:[{dx:4,r:18},{dx:210,r:18}], mutable:'none', dc:2, footprint:[4.2,2], asset:'glb:dead_twisted_tree' },
];
export const kitById = (id: string) => KIT.find(p => p.pieceId === id);
