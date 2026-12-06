sekret_word = input("Введите слово для игры: ")
print("\033[2J")
win = False
all_letters = []
true_letters = []
points = [0, 0, 0]
counter = 0
while not win:
    letter = input(f"\n\nИгрок {counter + 1} введите букву: ")
    if letter in all_letters:
        print("Вы уже вводили эту букву")
    else:
        all_letters.append(letter)
        if letter in sekret_word:
            true_letters.append(letter)
            print(f"Вы угадали букву: {letter}")
            points[counter] += 1
        else:
            print(f"Буквы {letter} нет в слове")
        print(f"Ваши очки: {points[counter]}")
    win = True
    for symbol in sekret_word:
        if symbol in true_letters:
            print(symbol, end="")
        else:
            print("*", end="")
            win = False
    counter += 1
    if counter == 3:
        counter = 0
print(f"""\nОчки игроков:
Игрок 1: {points[0]}
Игрок 2: {points[1]}
Игрок 3: {points[2]}
""")