# Session 2026-12-11 inventory fixes

## Objective

Stamp the three Leanbot master columns from a completed check, take Acquisition Date on registration, and make the kit checklist and the repair and history pages follow the parts each kit has.

## Work Done

- DEC-2026-12-11-001 is locked. A spreadsheet change is an Omni prompt. The standing rule in `.cursor/rules/dhpc-inventory.mdc` says the same sentence.
- `commitRepairCheckingBulk_` appends `LEANBOT_INSPECTION_LOG`. A Functional or Defective check writes Latest Completed Inspection Date and Latest Inspection ID. An Incomplete check is a Draft and does not overwrite those two. Repair Status is Fixed, Under Repair, In progress, Repair will not be attempted again, or Taken out.
- Register requires Acquisition Date. Year Arrived is that date's year. The download template column is Acquisition Date.
- The open repair check uses the table width. The … button is blue. Leanbot History puts the note and the part line in the wide column.
- `KIT_COMPONENT_CONFIG` gains Component Name. IoT kit has 27 parts, Advanced kit 20, Standard Kit 17, the same list for V1, V2, and V3. A blank cell on a part the kit does not include does not make the check Incomplete.
- All 5 local Node test suites passed (191, 96, 106, 74, and 97 assertions). The page was checked in the browser: the … button is blue, a Standard Kit check lists 17 parts across the row, and a selected history note stays on one readable line. Nothing was deployed. The Google Sheet was not opened.

## Decisions Made

DEC-2026-12-11-001. Omni edits the spreadsheet.

## Sheet edit for OMNI

Do not run this from the repo. It is for the test copy only, spreadsheet `1_WitmGJesheXZXfiRg-BCgirHBBoi-n6B0FJ-j-mxHU` (DHPC_Inventory_System TEST COPY). Do not open the live spreadsheet `1mebwpx8IJ7H_Fmd746NmN_waftwQDGIlMp4DvNzO6Ro`.

- On `KIT_COMPONENT_CONFIG`, add the header `Component Name` immediately after `Material ID` if that header is missing. Leave Kit Type, Version, Material ID, and Required where they are.
- For each kit type below, and for each of V1, V2, and V3, append one row per part when that Kit Type + Version + Component Name is not already there. Set Required to `Yes`. Leave Material ID blank. Do not delete existing rows. Do not rename Serial Number. Do not change any other tab.

IoT kit (27):

Arduino Nano; Left Servo; Right Servo; RGB LEDs; Ultrasonic Sensor HC-SR04; Stepper Motor Left; Stepper Motor Right; IR Sensors (8x) ITR20001/T; Bluetooth Module HC-05; Color & Gesture Sensor APDS-9960; Sound Sensor MAX4466; Gyro Sensor MPU6050; WiFi Module ESP-01S; Soil Moisture Sensor HW-390; Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5); Pulse Oximeter MAX30102; OLED Display SSD1306 128×64 I2C; Motion Detector HC-SR501; IOT Extension; Type C Converter; Download Cable; Red Remover; Power Bank; Main Board; Power Meter; Lithium Battery 3.2V; Power Button.

Advanced kit (20): the IoT list without WiFi Module ESP-01S, Soil Moisture Sensor HW-390, Temperature & Humidity Sensor BME/BMP280 (0x76, A4/A5), Pulse Oximeter MAX30102, OLED Display SSD1306 128×64 I2C, Motion Detector HC-SR501, and IOT Extension.

Standard Kit (17): the Advanced list without Color & Gesture Sensor APDS-9960, Sound Sensor MAX4466, and Gyro Sensor MPU6050.

That is 192 rows: 64 parts times V1, V2, and V3.

## Related Notes

- [[Hub]]
- DEC-2026-12-11-001
- DEC-2026-12-10-001
- DEC-2026-12-09-013
