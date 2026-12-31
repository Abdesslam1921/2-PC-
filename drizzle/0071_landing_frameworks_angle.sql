ALTER TABLE `landing_pages` MODIFY `framework` enum('AIDA','PAS','BAB') NOT NULL DEFAULT 'AIDA';
--> statement-breakpoint
ALTER TABLE `landing_pages` ADD `angle` enum('result','visual_proof','mistake_discovery','comparison','objection','story_scene','maker_trust','sensation','price_math','direct_offer','value_anatomy','bundle');
--> statement-breakpoint
ALTER TABLE `landing_pages` ADD `awarenessLevel` int;
--> statement-breakpoint
ALTER TABLE `landing_sections` CHANGE `aidaStage` `frameworkStage` enum('attention','interest','desire','action','problem','agitate','solution','before','after','bridge') NOT NULL;
