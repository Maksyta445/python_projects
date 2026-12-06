win_state = False
playing_field = list(range(1, 10))
counter = 0
all_win_coords = (
    (1, 2, 3),
    (4, 5, 6),
    (7, 8, 9),
    (1, 5, 9),
    (3, 5, 7),
    (1, 4, 7),
    (2, 5, 8),
    (3, 6, 9),
)

while not win_state:
    if counter % 2 == 0:
        player = "0"
    else:
        player = "X"
    print(f"Ход игрока {player}:")
    for num in range(0, 9, 3):
        print("|", playing_field[num], "|", playing_field[num + 1], "|", playing_field[num + 2], "|")
 
    valid = False
    while not valid:
        position = int(input(f"Куда хотите поставить {player}? ")) 
        if position in playing_field:
            playing_field[position - 1] = player
            valid = True
        else:
            print("❌Клетка уже занята!")
    if counter >= 4:
        for one, two, three in all_win_coords:
            if playing_field[one - 1] == playing_field[two - 1] == playing_field[three - 1]:
                print(f"🎉Поздравляем, победил игрок {player}🎉. Игра окончена.")
                print("Спасибо за игру!")
                win_state = True
                break
        if counter == 8 and not win_state:
            print("🤝Ничья!🤝")
            win_state = True
            break
    counter += 1