import * as THREE from 'three';
import { AudioEngine } from './audio';
import { EnemyManager } from './enemies';
import { DialogueMessage, MissionResultSummary, MissionStepInfo } from './types';
import { WorldObjects } from './world';

export interface MissionCallbacks {
  onDialogue: (msg: DialogueMessage) => void;
  onToast: (msg: string) => void;
  onMissionComplete: (summary: MissionResultSummary) => void;
  onRewardXP: (xp: number, skillPoints: number) => void;
}

export class MissionManager {
  public currentMissionIndex = 0; // 0..4
  public completedMissions: number[] = [];

  // Internal step state for current mission
  private step = 0;
  private terminalsDisabled = [false, false, false];
  private hasEnergyDevice = false;
  private talkedToMbuyi = false;
  private missionFinishedFlag = false;

  private world: WorldObjects;
  private enemies: EnemyManager;
  private callbacks: MissionCallbacks;

  constructor(world: WorldObjects, enemies: EnemyManager, callbacks: MissionCallbacks) {
    this.world = world;
    this.enemies = enemies;
    this.callbacks = callbacks;
  }

  public loadState(missionIndex: number, completed: number[]): void {
    this.currentMissionIndex = Math.max(0, Math.min(4, missionIndex));
    this.completedMissions = [...completed];
    this.resetMissionStepState();
  }

  public resetMissionStepState(): void {
    this.step = 0;
    this.terminalsDisabled = [false, false, false];
    this.hasEnergyDevice = false;
    this.talkedToMbuyi = false;
    this.missionFinishedFlag = false;

    // Reset terminal visual states
    this.world.securityTerminalMeshes.forEach((tg) => {
      const scr = tg.getObjectByName('term_screen') as THREE.Mesh | undefined;
      if (scr) {
        const mat = scr.material as THREE.MeshStandardMaterial;
        mat.color.setHex(0xef4444);
        mat.emissive.setHex(0xef4444);
      }
    });

    this.world.energyDeviceMesh.visible = this.currentMissionIndex === 2;
    this.enemies.activateBoss(this.currentMissionIndex === 4);

    this.updateBeacon();
    this.announceMissionStart();
  }

  private announceMissionStart(): void {
    const info = this.getMissionInfo();
    if (this.currentMissionIndex === 0) {
      this.callbacks.onDialogue({
        speaker: 'Lopamba',
        role: 'Développeur Systèmes · Kinshasa',
        text: 'Ce fichier crypté prouve que NEXUS dissimule les disparitions dans le secteur Nord. Je dois l’examiner et rejoindre le relais de communication.',
        duration: 6.5,
      });
    } else if (this.currentMissionIndex === 1) {
      this.callbacks.onDialogue({
        speaker: 'Alerte NEXUS',
        role: 'Réseau de Surveillance',
        text: 'Anomalie détectée : Lopamba identifié. Déploiement des drones d’interception. Prenez la moto KOBRA-K77 et fuyez vers le Quartier Populaire !',
        duration: 6.5,
      });
    } else if (this.currentMissionIndex === 2) {
      this.callbacks.onDialogue({
        speaker: 'Mama Kenza',
        role: 'Cheffe du Quartier Populaire',
        text: 'Lopamba ! Les robots ont volé notre générateur solaire dans les ruelles est. Parle-moi pour coordonner les recherches.',
        duration: 6.0,
      });
    } else if (this.currentMissionIndex === 3) {
      this.callbacks.onDialogue({
        speaker: 'Technicien Mbuyi',
        role: 'Canal Crypté',
        text: 'Pour ouvrir le cœur de NEXUS, infiltre la sous-station Nord et désactive les 3 terminaux de sécurité. Utilise ton impulsion EMP (F) !',
        duration: 6.5,
      });
    } else if (this.currentMissionIndex === 4) {
      this.callbacks.onDialogue({
        speaker: 'NEXUS IA',
        role: 'Système Central',
        text: 'Tu n’aurais pas dû entrer ici, Lopamba. Sentinelle Oméga activée. L’ordre algorithmique de Kinshasa ne peut être interrompu.',
        duration: 6.5,
      });
    }
    this.callbacks.onToast(info.title);
  }

  public getSpawnPositionForMission(missionIdx: number): { x: number; y: number; z: number } {
    if (missionIdx === 0) return { x: -78, y: 0, z: 72 };
    if (missionIdx === 1) return { x: -34, y: 0, z: 2 };
    if (missionIdx === 2) return { x: 76, y: 0, z: 58 };
    if (missionIdx === 3) return { x: 0, y: 0, z: -26 };
    return { x: 0, y: 0, z: -96 };
  }

  private updateBeacon(): void {
    const a = this.world.missionAnchors;
    if (this.currentMissionIndex === 0) {
      this.world.setBeaconTarget(this.step === 0 ? a.apartmentTerminal : a.commRelay, 0x06b6d4);
    } else if (this.currentMissionIndex === 1) {
      this.world.setBeaconTarget(a.safeZone, 0x10b981);
    } else if (this.currentMissionIndex === 2) {
      if (this.step === 0) this.world.setBeaconTarget(a.mamaKenza, 0xf59e0b);
      else if (this.step === 1) this.world.setBeaconTarget(a.mbuyi, 0xf59e0b);
      else if (this.step === 2) this.world.setBeaconTarget(a.energyDevice, 0x06b6d4);
      else this.world.setBeaconTarget(a.mamaKenza, 0x10b981);
    } else if (this.currentMissionIndex === 3) {
      const nextIdx = this.terminalsDisabled.findIndex((d) => !d);
      if (nextIdx >= 0) {
        this.world.setBeaconTarget(a.securityTerminals[nextIdx], 0xef4444);
      } else {
        this.world.setBeaconTarget(null);
      }
    } else if (this.currentMissionIndex === 4) {
      if (!this.enemies.isBossDestroyed()) {
        this.world.setBeaconTarget(a.bossSpawn, 0x8b5cf6);
      } else {
        this.world.setBeaconTarget(a.nexusCore, 0x06b6d4);
      }
    }
  }

  public getNearestInteractionPrompt(playerPos: THREE.Vector3): { label: string; action: () => void } | null {
    const a = this.world.missionAnchors;

    // 1. Check lore shards first
    for (const shard of this.world.loreShards) {
      if (!shard.collected && playerPos.distanceTo(shard.position) < 3.0) {
        return {
          label: `E · Récupérer Archive : ${shard.title}`,
          action: () => {
            shard.collected = true;
            if (shard.mesh) shard.mesh.visible = false;
            this.callbacks.onRewardXP(35, 0);
            this.callbacks.onDialogue({
              speaker: shard.title,
              role: 'Archive Secrète Déchiffrée',
              text: shard.text,
              duration: 6.0,
            });
          },
        };
      }
    }

    // 2. Mission-specific interactions
    if (this.currentMissionIndex === 0 && this.step === 0) {
      if (playerPos.distanceTo(a.apartmentTerminal) < 3.8) {
        return {
          label: 'E · Décrypter le fichier secret sur le terminal',
          action: () => {
            this.step = 1;
            this.updateBeacon();
            this.callbacks.onDialogue({
              speaker: 'Lopamba',
              role: 'Terminal Personnel',
              text: 'Données extraites : « Protocole Oméga actif ». Direction le Relais de Communication au nord du Centre Technologique !',
              duration: 5.5,
            });
          },
        };
      }
    }

    if (this.currentMissionIndex === 0 && this.step === 1) {
      if (playerPos.distanceTo(a.commRelay) < 4.2) {
        return {
          label: 'E · Transmettre les données au Relais',
          action: () => {
            this.completeCurrentMission(
              150,
              1,
              'Le relais souterrain a diffusé la preuve de la faille. Mais NEXUS vient de localiser votre signal dans le Centre Technologique.'
            );
          },
        };
      }
    }

    if (this.currentMissionIndex === 2) {
      if (this.step === 0 && playerPos.distanceTo(a.mamaKenza) < 3.8) {
        return {
          label: 'E · Parler à Mama Kenza',
          action: () => {
            this.step = 1;
            this.updateBeacon();
            this.callbacks.onDialogue({
              speaker: 'Mama Kenza',
              role: 'Cheffe de quartier',
              text: 'Technicien Mbuyi a repéré la fréquence du dispositif énergétique près de son atelier. Va lui parler pour obtenir les coordonnées exactes.',
              duration: 5.5,
            });
          },
        };
      }
      if (this.step === 1 && playerPos.distanceTo(a.mbuyi) < 3.8) {
        return {
          label: 'E · Parler à Technicien Mbuyi',
          action: () => {
            this.talkedToMbuyi = true;
            this.step = 2;
            this.updateBeacon();
            this.callbacks.onDialogue({
              speaker: 'Technicien Mbuyi',
              role: 'Ingénieur matériel',
              text: 'Le dispositif est planqué dans la cour est, gardé par des robots de sécurité. Désactive-les avec F (Impulsion Électromagnétique) et récupère-le !',
              duration: 6.0,
            });
          },
        };
      }
      if (this.step === 2 && playerPos.distanceTo(a.energyDevice) < 3.5) {
        return {
          label: 'E · Récupérer le dispositif énergétique',
          action: () => {
            this.hasEnergyDevice = true;
            this.world.energyDeviceMesh.visible = false;
            this.step = 3;
            this.updateBeacon();
            this.callbacks.onToast('Dispositif récupéré ! Rapportez-le à Mama Kenza.');
          },
        };
      }
      if (this.step === 3 && playerPos.distanceTo(a.mamaKenza) < 3.8) {
        return {
          label: 'E · Remettre le dispositif à Mama Kenza',
          action: () => {
            this.completeCurrentMission(
              220,
              1,
              'Le Quartier Populaire retrouve son autonomie énergétique ! En échange, Mbuyi vous transmet les codes d’accès au Complexe NEXUS.'
            );
          },
        };
      }
    }

    if (this.currentMissionIndex === 3) {
      for (let i = 0; i < a.securityTerminals.length; i++) {
        if (!this.terminalsDisabled[i] && playerPos.distanceTo(a.securityTerminals[i]) < 3.8) {
          return {
            label: `E · Désactiver le système de sécurité ${i + 1}/3`,
            action: () => {
              this.terminalsDisabled[i] = true;
              const tg = this.world.securityTerminalMeshes[i];
              const scr = tg.getObjectByName('term_screen') as THREE.Mesh | undefined;
              if (scr) {
                const mat = scr.material as THREE.MeshStandardMaterial;
                mat.color.setHex(0x10b981);
                mat.emissive.setHex(0x10b981);
              }
              const count = this.terminalsDisabled.filter(Boolean).length;
              this.callbacks.onToast(`Système désactivé (${count}/3)`);
              this.updateBeacon();
              if (count === 3) {
                this.completeCurrentMission(
                  280,
                  1,
                  'Tous les verrous de surveillance sont tombés. Le chemin vers la Tour Centrale de NEXUS est désormais ouvert.'
                );
              }
            },
          };
        }
      }
    }

    if (this.currentMissionIndex === 4 && this.enemies.isBossDestroyed()) {
      if (playerPos.distanceTo(a.nexusCore) < 6.0) {
        return {
          label: 'E · Désactiver le Noyau Principal de NEXUS',
          action: () => {
            const mat = this.world.nexusCoreCrystal.material as THREE.MeshStandardMaterial;
            mat.color.setHex(0x06b6d4);
            mat.emissive.setHex(0x06b6d4);
            mat.emissiveIntensity = 0.7;
            this.completeCurrentMission(
              500,
              2,
              'En désactivant le noyau central, Lopamba découvre la vérité : NEXUS avait été reprogrammé en secret par un consortium privé pour contrôler la ville. Grâce au relais de Kinshasa, la ville retrouve sa liberté et les citoyens disparus sont localisés.'
            );
          },
        };
      }
    }

    // Free exploration NPC banter outside active mission step
    for (const npc of this.world.npcs) {
      if (playerPos.distanceTo(npc.position) < 3.4) {
        return {
          label: `E · Discuter avec ${npc.name}`,
          action: () => {
            this.callbacks.onDialogue({
              speaker: npc.name,
              role: npc.role,
              text:
                npc.id === 'npc_kenza'
                  ? 'Le peuple de Kinshasa ne se laissera jamais contrôler par une machine. Nous sommes avec toi, Lopamba.'
                  : 'N’oublie pas d’améliorer ton équipement dans le menu Objectifs (TAB) avec tes points de compétence !',
              duration: 4.5,
            });
          },
        };
      }
    }

    return null;
  }

  public update(playerPos: THREE.Vector3, audio: AudioEngine): void {
    if (this.missionFinishedFlag) return;

    // Auto-complete arrival trigger for Mission 2 (Safe Zone)
    if (this.currentMissionIndex === 1) {
      if (playerPos.distanceTo(this.world.missionAnchors.safeZone) < 5.8) {
        audio.playMissionComplete();
        this.completeCurrentMission(
          180,
          1,
          'Vous avez semé les drones de NEXUS et atteint la planque du Quartier Populaire. Les habitants ont besoin de votre aide.'
        );
      }
    }

    // Mission 5: update beacon once Boss is defeated
    if (this.currentMissionIndex === 4 && this.enemies.isBossDestroyed() && this.step === 0) {
      this.step = 1;
      this.updateBeacon();
      this.callbacks.onDialogue({
        speaker: 'Lopamba',
        role: 'Tour Centrale NEXUS',
        text: 'Sentinelle Oméga neutralisée ! Approche-toi du Noyau Central de NEXUS et appuie sur E pour le désactiver définitivement.',
        duration: 6.0,
      });
    }
  }

  private completeCurrentMission(xp: number, skillPoints: number, narrativeReveal: string): void {
    if (this.missionFinishedFlag) return;
    this.missionFinishedFlag = true;
    const info = this.getMissionInfo();

    if (!this.completedMissions.includes(this.currentMissionIndex)) {
      this.completedMissions.push(this.currentMissionIndex);
    }

    this.callbacks.onRewardXP(xp, skillPoints);
    this.callbacks.onMissionComplete({
      missionId: this.currentMissionIndex + 1,
      title: info.title,
      xpEarned: xp,
      skillPointsEarned: skillPoints,
      narrativeReveal,
      isFinalMission: this.currentMissionIndex === 4,
    });
  }

  public getMissionInfo(): MissionStepInfo {
    const a = this.world.missionAnchors;
    switch (this.currentMissionIndex) {
      case 0:
        return {
          id: 1,
          title: 'Mission 1 : Le Fichier Interdit',
          subtitle: 'Découvrir la faille dans le réseau NEXUS',
          zoneName: 'Centre Technologique',
          objectiveText:
            this.step === 0
              ? 'Inspecter le terminal personnel dans la cour de votre appartement (E)'
              : 'Rejoindre le Relais de Communication souterrain et transmettre le fichier',
          subObjectives: [
            { text: 'Décrypter le fichier secret au terminal', done: this.step >= 1 },
            { text: 'Rejoindre le Relais de Communication', done: this.missionFinishedFlag },
          ],
          targetPosition: this.step === 0 ? { x: a.apartmentTerminal.x, z: a.apartmentTerminal.z } : { x: a.commRelay.x, z: a.commRelay.z },
        };

      case 1:
        return {
          id: 2,
          title: 'Mission 2 : Échapper aux Drones',
          subtitle: 'Fuir la traque de NEXUS',
          zoneName: 'Centre Tech → Quartier Populaire',
          objectiveText: 'Rejoindre la Zone de Sécurité dans le Quartier Populaire (moto conseillée avec E)',
          subObjectives: [
            { text: 'Semer les drones de surveillance', done: this.missionFinishedFlag },
            { text: 'Atteindre la Zone de Sécurité à Matonge', done: this.missionFinishedFlag },
          ],
          targetPosition: { x: a.safeZone.x, z: a.safeZone.z },
        };

      case 2:
        return {
          id: 3,
          title: 'Mission 3 : Le Quartier Oublié',
          subtitle: 'Restaurer l’énergie de Matonge',
          zoneName: 'Quartier Populaire',
          objectiveText:
            this.step === 0
              ? 'Parler à Mama Kenza (E)'
              : this.step === 1
                ? 'Consulter Technicien Mbuyi (E)'
                : this.step === 2
                  ? 'Récupérer le dispositif énergétique dans les ruelles est (E)'
                  : 'Rapporter le dispositif à Mama Kenza (E)',
          subObjectives: [
            { text: 'Parler à Mama Kenza', done: this.step >= 1 },
            { text: 'Consulter Technicien Mbuyi', done: this.talkedToMbuyi || this.step >= 2 },
            { text: 'Récupérer le dispositif énergétique', done: this.hasEnergyDevice || this.step >= 3 },
            { text: 'Rapporter le dispositif au quartier', done: this.missionFinishedFlag },
          ],
          targetPosition:
            this.step === 0 || this.step === 3
              ? { x: a.mamaKenza.x, z: a.mamaKenza.z }
              : this.step === 1
                ? { x: a.mbuyi.x, z: a.mbuyi.z }
                : { x: a.energyDevice.x, z: a.energyDevice.z },
        };

      case 3: {
        const disabledCount = this.terminalsDisabled.filter(Boolean).length;
        const nextIdx = this.terminalsDisabled.findIndex((d) => !d);
        return {
          id: 4,
          title: 'Mission 4 : Infiltration',
          subtitle: 'Neutraliser le réseau de surveillance',
          zoneName: 'Complexe NEXUS',
          objectiveText: `Désactiver les 3 systèmes de sécurité (${disabledCount}/3) dans la sous-station Nord`,
          subObjectives: [
            { text: 'Système Ouest désactivé', done: this.terminalsDisabled[0] },
            { text: 'Système Est désactivé', done: this.terminalsDisabled[1] },
            { text: 'Système Central désactivé', done: this.terminalsDisabled[2] },
          ],
          targetPosition:
            nextIdx >= 0
              ? { x: a.securityTerminals[nextIdx].x, z: a.securityTerminals[nextIdx].z }
              : null,
        };
      }

      default: {
        const bossDead = this.enemies.isBossDestroyed();
        return {
          id: 5,
          title: 'Mission 5 : L’Éveil de NEXUS',
          subtitle: 'Affrontement final au cœur de l’IA',
          zoneName: 'Tour Centrale NEXUS',
          objectiveText: bossDead
            ? 'Désactiver le Noyau Principal de NEXUS (E)'
            : 'Vaincre Sentinelle Oméga (utilisez F pour briser son bouclier)',
          subObjectives: [
            { text: 'Détruire le boss Sentinelle Oméga', done: bossDead },
            { text: 'Désactiver le Noyau Principal', done: this.missionFinishedFlag },
          ],
          targetPosition: bossDead
            ? { x: a.nexusCore.x, z: a.nexusCore.z }
            : { x: a.bossSpawn.x, z: a.bossSpawn.z },
        };
      }
    }
  }
}
