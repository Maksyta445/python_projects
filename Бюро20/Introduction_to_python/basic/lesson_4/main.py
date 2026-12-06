import random


count = 0
for number in range(10):
    player = int(input("Сделай ход - 1-камень, 2-ножницы, 3-бумага: "))
    if player == 1:
        print("Ваш ход - камень")
    elif player == 2:
        print("Ваш ход - ножницы")
    elif player == 3:
        print("Ваш ход - бумага")
    else:
        print("Тут нет такой цифры")
        
    comp = random.randint(1, 3)
    if comp == 1:
        print("Ход компьютера - камень")
    elif comp == 2:
        print("Ход компьютера - ножницы")
    elif comp == 3:
        print("Ход компьютера - бумага")
              
    if player == comp:
        print("Ничья!")
    elif player == 1 and comp == 2 or \
         player == 2 and comp == 3 or \
         player == 3 and comp == 1:
        print("Игрок победил!")
        count = count + 1
    else:
        print("Компьютер победил!")
    print("Мои победы:", count, "\n")
    if count == 3:
        break