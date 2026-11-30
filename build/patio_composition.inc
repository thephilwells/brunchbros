PatioFurnitureWidths: db 4, 2, 5, 4
PatioFurnitureHeights: db 2, 2, 2, 2
PatioFurnitureTilePointers:
	dw PatioFurnitureTiles0
	dw PatioFurnitureTiles1
	dw PatioFurnitureTiles2
	dw PatioFurnitureTiles3
PatioFurnitureAlternateTilePointers:
	dw 0
	dw PatioFurnitureTiles1Alternate
	dw 0
	dw 0
PatioFurnitureTiles0:
	db 43, 44, 44, 45, 17, 46, 46, 17
PatioFurnitureTiles1:
	db 17, 47, 48, 49
PatioFurnitureTiles1Alternate:
	db 50, 17, 51, 52
PatioFurnitureTiles2:
	db 53, 54, 54, 54, 55, 56, 56, 56, 56, 56
PatioFurnitureTiles3:
	db 57, 58, 58, 59, 60, 61, 61, 62
PatioBackgroundWidths: db 4, 5, 3
PatioBackgroundHeights: db 2, 2, 4
PatioBackgroundTilePointers:
	dw PatioBackgroundTiles0
	dw PatioBackgroundTiles1
	dw PatioBackgroundTiles2
PatioBackgroundTiles0:
	db 63, 64, 65, 66, 67, 68, 69, 70
PatioBackgroundTiles1:
	db 71, 72, 73, 74, 75, 76, 77, 78, 79, 80
PatioBackgroundTiles2:
	db 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98
PatioCloudTiles: db 18, 19, 20
