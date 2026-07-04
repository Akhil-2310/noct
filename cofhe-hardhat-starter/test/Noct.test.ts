import { loadFixture, time } from '@nomicfoundation/hardhat-toolbox/network-helpers'
import hre from 'hardhat'
import { Encryptable, FheTypes } from '@cofhe/sdk'
import { expect } from 'chai'

const TASK_COFHE_MOCKS_DEPLOY = 'task:cofhe-mocks:deploy'

describe('Noct Protocol', function () {
	async function deployNoctFixture() {
		await hre.run(TASK_COFHE_MOCKS_DEPLOY)

		const [deployer, alice, bob] = await hre.ethers.getSigners()

		const MockUSDC = await hre.ethers.getContractFactory('MockUSDC')
		const NoctWETH = await hre.ethers.getContractFactory('NoctWETH')
		const NoctPayments = await hre.ethers.getContractFactory('NoctPayments')
		const NoctShield = await hre.ethers.getContractFactory('NoctShield')
		const NoctRiskEngine = await hre.ethers.getContractFactory('NoctRiskEngine')
		const NoctInterestEngine = await hre.ethers.getContractFactory('NoctInterestEngine')
		const NoctLending = await hre.ethers.getContractFactory('NoctLending')
		const NoctBorrowing = await hre.ethers.getContractFactory('NoctBorrowing')

		const usdc = await MockUSDC.connect(deployer).deploy()
		const weth = await NoctWETH.connect(deployer).deploy()
		const payments = await NoctPayments.connect(deployer).deploy()
		const paymentsAddress = await payments.getAddress()

		const usdcShield = await NoctShield.connect(deployer).deploy(
			await usdc.getAddress(),
			await weth.getAddress(),
			false,
			1n,
			paymentsAddress,
		)
		const ethShield = await NoctShield.connect(deployer).deploy(
			await usdc.getAddress(),
			await weth.getAddress(),
			true,
			10n ** 12n,
			paymentsAddress,
		)

		await payments.connect(deployer).registerShield(0, await usdcShield.getAddress())
		await payments.connect(deployer).registerShield(1, await ethShield.getAddress())

		const riskEngine = await NoctRiskEngine.connect(deployer).deploy()
		const interestEngine = await NoctInterestEngine.connect(deployer).deploy()
		const lending = await NoctLending.connect(deployer).deploy(paymentsAddress)
		const borrowing = await NoctBorrowing.connect(deployer).deploy(
			paymentsAddress,
			await lending.getAddress(),
			await riskEngine.getAddress(),
		)

		const lendingAddress = await lending.getAddress()
		const borrowingAddress = await borrowing.getAddress()

		await payments.connect(deployer).setAuthorizedModule(lendingAddress, true)
		await payments.connect(deployer).setAuthorizedModule(borrowingAddress, true)
		await lending.connect(deployer).setBorrowingModule(borrowingAddress)
		await lending.connect(deployer).setInterestEngine(await interestEngine.getAddress())
		await borrowing.connect(deployer).setInterestEngine(await interestEngine.getAddress())
		await riskEngine.connect(deployer).setAuthorizedCaller(borrowingAddress, true)
		await interestEngine.connect(deployer).setAuthorizedCaller(lendingAddress, true)
		await interestEngine.connect(deployer).setAuthorizedCaller(borrowingAddress, true)

		const aliceClient = await hre.cofhe.createClientWithBatteries(alice)
		const bobClient = await hre.cofhe.createClientWithBatteries(bob)

		return { usdc, usdcShield, payments, lending, borrowing, interestEngine, deployer, alice, bob, aliceClient, bobClient }
	}

	async function encryptAmount(client: Awaited<ReturnType<typeof hre.cofhe.createClientWithBatteries>>, amount: bigint) {
		return (await client.encryptInputs([Encryptable.uint64(amount)]).execute())[0]
	}

	async function decryptBalance(
		client: Awaited<ReturnType<typeof hre.cofhe.createClientWithBatteries>>,
		handle: string,
	) {
		return client.decryptForView(handle, FheTypes.Uint64).execute()
	}

	async function shieldUsdc(usdc: any, usdcShield: any, payments: any, user: any, amount: bigint, deployer?: any) {
		if (deployer) {
			await usdc.connect(deployer).mint(user.address, amount)
		} else {
			await usdc.connect(user).faucet()
		}
		await usdc.connect(user).approve(await usdcShield.getAddress(), amount)
		await payments.connect(user).shieldToken(0, amount)
	}

	it('shields mUSDC and reads encrypted wallet balance', async function () {
		const { usdc, usdcShield, payments, deployer, alice, aliceClient } = await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 1000n, deployer)

		const handle = await payments.connect(alice).getWalletBalance(0)
		expect(await decryptBalance(aliceClient, handle)).to.equal(1000n)
	})

	it('claims mUSDC from the faucet', async function () {
		const { usdc, alice } = await loadFixture(deployNoctFixture)

		await usdc.connect(alice).faucet()

		expect(await usdc.balanceOf(alice.address)).to.equal(10_000n * 10n ** 6n)
	})

	it('shields native ETH into confidential balance', async function () {
		const { payments, alice, aliceClient } = await loadFixture(deployNoctFixture)

		await payments.connect(alice).shieldEth({ value: 2n * 10n ** 12n })

		const handle = await payments.connect(alice).getWalletBalance(1)
		expect(await decryptBalance(aliceClient, handle)).to.equal(2n)
	})

	it('transfers confidential mUSDC privately between users', async function () {
		const { usdc, usdcShield, payments, deployer, alice, bob, aliceClient, bobClient } = await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 500n, deployer)
		await payments
			.connect(alice)
			.transferPrivate(bob.address, 0, await encryptAmount(aliceClient, 200n))

		const aliceHandle = await payments.connect(alice).getWalletBalance(0)
		const bobHandle = await payments.connect(bob).getWalletBalance(0)

		expect(await decryptBalance(aliceClient, aliceHandle)).to.equal(300n)
		expect(await decryptBalance(bobClient, bobHandle)).to.equal(200n)
	})

	it('requests unshield from encrypted wallet balance', async function () {
		const { usdc, usdcShield, payments, deployer, alice, aliceClient } = await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 500n, deployer)

		const tx = await payments
			.connect(alice)
			.requestUnshield(0, await encryptAmount(aliceClient, 200n))
		const receipt = await tx.wait()

		const requested = receipt?.logs.find((log) => {
			try {
				return payments.interface.parseLog(log)?.name === 'UnshieldRequested'
			} catch {
				return false
			}
		})
		expect(requested).to.not.equal(undefined)

		const walletHandle = await payments.connect(alice).getWalletBalance(0)
		expect(await decryptBalance(aliceClient, walletHandle)).to.equal(300n)
	})

	it('supplies shielded assets to NoctLending and withdraws', async function () {
		const { usdc, usdcShield, payments, lending, deployer, alice, aliceClient } = await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 1000n, deployer)
		await lending.connect(alice).supply(0, await encryptAmount(aliceClient, 600n))

		const suppliedHandle = await lending.connect(alice).getSupplied(0)
		const walletHandle = await payments.connect(alice).getWalletBalance(0)

		expect(await decryptBalance(aliceClient, suppliedHandle)).to.equal(600n)
		expect(await decryptBalance(aliceClient, walletHandle)).to.equal(400n)

		await lending.connect(alice).withdrawSupply(0, await encryptAmount(aliceClient, 200n))

		expect(await decryptBalance(aliceClient, await lending.connect(alice).getSupplied(0))).to.equal(400n)
		expect(await decryptBalance(aliceClient, await payments.connect(alice).getWalletBalance(0))).to.equal(600n)
	})

	it('borrows against encrypted collateral using the risk engine', async function () {
		const { usdc, usdcShield, payments, lending, borrowing, deployer, alice, bob, aliceClient, bobClient } =
			await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 10000n, deployer)
		await lending.connect(alice).supply(0, await encryptAmount(aliceClient, 8000n))

		await shieldUsdc(usdc, usdcShield, payments, bob, 10000n, deployer)
		await borrowing.connect(bob).addCollateral(0, await encryptAmount(bobClient, 4000n))
		await borrowing.connect(bob).borrow(0, await encryptAmount(bobClient, 2500n))

		const debtHandle = await borrowing.connect(bob).getBorrowed(0)
		const walletHandle = await payments.connect(bob).getWalletBalance(0)

		expect(await decryptBalance(bobClient, debtHandle)).to.equal(2500n)
		expect(await decryptBalance(bobClient, walletHandle)).to.equal(8500n)
	})

	it('accrues supply interest over time', async function () {
		const { usdc, usdcShield, payments, lending, deployer, alice, aliceClient } = await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 1000n, deployer)
		await lending.connect(alice).supply(0, await encryptAmount(aliceClient, 1000n))

		await time.increase(365 * 24 * 60 * 60)
		await lending.connect(alice).accrueSupplyPosition(0)

		const suppliedHandle = await lending.connect(alice).getSupplied(0)
		await hre.cofhe.mocks.expectPlaintext(suppliedHandle, 1050n)
	})

	it('withdraws supplied USDC after interest accrual', async function () {
		const { usdc, usdcShield, payments, lending, deployer, alice, aliceClient } = await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 1000n, deployer)
		await lending.connect(alice).supply(0, await encryptAmount(aliceClient, 1000n))

		await time.increase(365 * 24 * 60 * 60)
		await lending.connect(alice).withdrawSupply(0, await encryptAmount(aliceClient, 200n))

		const suppliedHandle = await lending.connect(alice).getSupplied(0)
		const walletHandle = await payments.connect(alice).getWalletBalance(0)

		await hre.cofhe.mocks.expectPlaintext(suppliedHandle, 850n)
		await hre.cofhe.mocks.expectPlaintext(walletHandle, 200n)
	})

	it('accrues borrow interest over time', async function () {
		const { usdc, usdcShield, payments, lending, borrowing, deployer, alice, bob, aliceClient, bobClient } =
			await loadFixture(deployNoctFixture)

		await shieldUsdc(usdc, usdcShield, payments, alice, 10000n, deployer)
		await lending.connect(alice).supply(0, await encryptAmount(aliceClient, 8000n))

		await shieldUsdc(usdc, usdcShield, payments, bob, 10000n, deployer)
		await borrowing.connect(bob).addCollateral(0, await encryptAmount(bobClient, 4000n))
		await borrowing.connect(bob).borrow(0, await encryptAmount(bobClient, 2500n))

		await time.increase(365 * 24 * 60 * 60)
		await borrowing.connect(bob).accrueBorrowPosition(0)

		const debtHandle = await borrowing.connect(bob).getBorrowed(0)
		await hre.cofhe.mocks.expectPlaintext(debtHandle, 2750n)
	})
})
